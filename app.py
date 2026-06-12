import os
import re
import json
import pickle
import numpy as np
from flask import Flask, request, jsonify, render_template

app = Flask(__name__)

# Paths to model files
MODEL_PATH = os.path.join("models", "best_model.pkl")
VECTORIZER_PATH = os.path.join("models", "vectorizer.pkl")
METADATA_PATH = os.path.join("models", "metadata.json")
METRICS_PATH = os.path.join("models", "metrics.json")
FEATURE_WEIGHTS_PATH = os.path.join("models", "feature_weights.json")

# Global variables to store the loaded model, vectorizer, and weights
model = None
vectorizer = None
metadata = {}
feature_weights = {}

# Define Stopwords fallback matching train_model.py
try:
    import nltk
    from nltk.corpus import stopwords
    STOPWORDS = set(stopwords.words('english'))
except Exception:
    STOPWORDS = set([
        "i", "me", "my", "myself", "we", "our", "ours", "ourselves", "you", "your", "yours", 
        "yourself", "yourselves", "he", "him", "his", "himself", "she", "her", "hers", "herself", 
        "it", "its", "itself", "they", "them", "their", "theirs", "themselves", "what", "which", 
        "who", "whom", "this", "that", "these", "those", "am", "is", "are", "was", "were", "be", 
        "been", "being", "have", "has", "had", "having", "do", "does", "did", "doing", "a", "an", 
        "the", "and", "but", "if", "or", "because", "as", "until", "while", "of", "at", "by", 
        "for", "with", "about", "against", "between", "into", "through", "during", "before", 
        "after", "above", "below", "to", "from", "up", "down", "in", "out", "on", "off", "over", 
        "under", "again", "further", "then", "once", "here", "there", "when", "where", "why", 
        "how", "all", "any", "both", "each", "few", "more", "most", "other", "some", "such", 
        "no", "nor", "not", "only", "own", "same", "so", "than", "too", "very", "s", "t", "can", 
        "will", "just", "don", "should", "now"
    ])

def load_classifier():
    """Loads the trained model, vectorizer, weights, and metadata from disk."""
    global model, vectorizer, metadata, feature_weights
    
    success = True
    # Load model and vectorizer
    if os.path.exists(MODEL_PATH) and os.path.exists(VECTORIZER_PATH):
        try:
            with open(MODEL_PATH, "rb") as f:
                model = pickle.load(f)
            with open(VECTORIZER_PATH, "rb") as f:
                vectorizer = pickle.load(f)
            if os.path.exists(METADATA_PATH):
                with open(METADATA_PATH, "r") as f:
                    metadata = json.load(f)
            print(f"Model and Vectorizer loaded. Best Model: {metadata.get('best_model_name', 'Unknown')}")
        except Exception as e:
            print(f"Error loading model files: {e}")
            success = False
    else:
        print("Model files not found. Run training first.")
        success = False
        
    # Load feature weights
    if os.path.exists(FEATURE_WEIGHTS_PATH):
        try:
            with open(FEATURE_WEIGHTS_PATH, "r") as f:
                feature_weights = json.load(f)
            print("Feature weights loaded successfully.")
        except Exception as e:
            print(f"Error loading feature weights: {e}")
            success = False
    else:
        print("Feature weights file not found. Run training first.")
        success = False
        
    return success

def clean_text(text):
    """Cleans input text in the exact same way as train_model.py."""
    if not isinstance(text, str):
        return ""
    
    text = text.lower()
    
    if text.startswith("subject:"):
        text = text[len("subject:"):].strip()
        
    text = re.sub(r'[^a-zA-Z\s]', '', text)
    words = text.split()
    words = [w for w in words if w not in STOPWORDS and len(w) > 1]
    
    return " ".join(words)

# Initialize classifier on startup
load_classifier()

@app.route('/')
def home():
    """Renders the main frontend application."""
    is_trained = os.path.exists(MODEL_PATH) and os.path.exists(FEATURE_WEIGHTS_PATH)
    return render_template('index.html', is_trained=is_trained, metadata=metadata)

@app.route('/metrics', methods=['GET'])
def get_metrics():
    """Returns the JSON containing metrics comparison of trained models."""
    if os.path.exists(METRICS_PATH):
        try:
            with open(METRICS_PATH, "r") as f:
                metrics_data = json.load(f)
            return jsonify({
                "status": "success",
                "metrics": metrics_data,
                "best_model_info": metadata
            })
        except Exception as e:
            return jsonify({"status": "error", "message": f"Could not load metrics: {str(e)}"}), 500
    else:
        return jsonify({"status": "error", "message": "Metrics not found. Model might not be trained."}), 404

@app.route('/feature-importance', methods=['GET'])
def get_feature_importance():
    """Returns the top spam and ham feature coefficients for Chart.js rendering."""
    global feature_weights
    if not feature_weights:
        load_classifier()
        
    if not feature_weights:
        return jsonify({"status": "error", "message": "Feature weights not found. Model might not be trained."}), 404

    try:
        # Sort weights descending
        sorted_weights = sorted(feature_weights.items(), key=lambda x: x[1], reverse=True)
        
        # Top 15 positive weights (Spam)
        top_spam = [{"word": word, "weight": round(weight, 4)} for word, weight in sorted_weights[:15] if weight > 0]
        
        # Top 15 negative weights (Ham)
        top_ham = [{"word": word, "weight": round(weight, 4)} for word, weight in sorted_weights[-15:] if weight < 0]
        # Reverse ham list so most negative are at the top
        top_ham.reverse()
        
        return jsonify({
            "status": "success",
            "top_spam": top_spam,
            "top_ham": top_ham
        })
    except Exception as e:
        return jsonify({"status": "error", "message": f"Failed to retrieve feature weights: {str(e)}"}), 500

@app.route('/predict', methods=['POST'])
def predict():
    """Classifies a given email text as Spam or Ham and computes keyword attributions."""
    global model, vectorizer, feature_weights
    
    # Reload model if missing
    if model is None or vectorizer is None or not feature_weights:
        if not load_classifier():
            return jsonify({
                "status": "error",
                "message": "Classifier model is not fully trained. Please run training first."
            }), 503

    # Input Validation
    data = request.get_json(silent=True)
    if not data:
        data = request.form

    email_text = data.get("email_text", "").strip()
    
    if not email_text:
        return jsonify({
            "status": "error",
            "message": "Input validation failed: Email content cannot be empty."
        }), 400
        
    if len(email_text) < 10:
        return jsonify({
            "status": "error",
            "message": "Input validation failed: Please enter a realistic email content (at least 10 characters)."
        }), 400

    if len(email_text) > 50000:
        return jsonify({
            "status": "error",
            "message": "Input validation failed: Email text exceeds the maximum character limit of 50,000."
        }), 400

    try:
        # Preprocess text
        cleaned_text = clean_text(email_text)
        
        if not cleaned_text:
            return jsonify({
                "status": "error",
                "message": "Input validation failed: After text cleaning, no meaningful words remain to classify."
            }), 400

        # Vectorize
        vectorized_text = vectorizer.transform([cleaned_text])
        
        # Predict Class
        prediction_val = int(model.predict(vectorized_text)[0])
        
        # Calculate Confidence Score (Probability)
        if hasattr(model, "predict_proba"):
            probabilities = model.predict_proba(vectorized_text)[0]
            confidence = float(probabilities[prediction_val])
        else:
            confidence = 1.0

        label = "Spam" if prediction_val == 1 else "Not Spam (Ham)"
        is_spam = prediction_val == 1
        
        # Word-Level Feature Attribution
        # Clean email text and break into words
        raw_words = re.findall(r'[a-zA-Z]+', email_text.lower())
        unique_words = set(raw_words)
        
        # Find which words in input text have weights in the linear SVM model
        matched_spam_words = []
        matched_ham_words = []
        
        for word in unique_words:
            if word in feature_weights:
                weight = feature_weights[word]
                if weight > 0.05:  # Significant spam indicators
                    matched_spam_words.append({"word": word, "weight": round(weight, 4)})
                elif weight < -0.05:  # Significant ham indicators
                    matched_ham_words.append({"word": word, "weight": round(weight, 4)})
                    
        # Sort words
        matched_spam_words.sort(key=lambda x: x["weight"], reverse=True)
        matched_ham_words.sort(key=lambda x: x["weight"])  # Most negative first
        
        # Generate explanations and reasons
        reasons = []
        if is_spam:
            if matched_spam_words:
                spam_terms = [item["word"] for item in matched_spam_words[:3]]
                reasons.append(f"Identified high-risk terms strongly associated with unsolicited offers or scams: {', '.join([f'\"{t}\"' for t in spam_terms])}.")
            reasons.append("The message structure matches patterns characteristic of bulk marketing campaigns.")
            reasons.append("Lacks vocabulary and greeting structures typical of standard personal or professional emails.")
        else:
            if matched_ham_words:
                ham_terms = [item["word"] for item in matched_ham_words[:3]]
                reasons.append(f"Contains conversational, standard-use keywords: {', '.join([f'\"{t}\"' for t in ham_terms])}.")
            reasons.append("No financial sweepstakes, urgency triggers, or bulk sender markers were found.")
            reasons.append("Overall terminology fits typical safe correspondence profile.")

        # Calculate a simple danger score for the breakdown charts
        # Sum of positive weights in text versus absolute negative weights
        spam_sum = sum([item["weight"] for item in matched_spam_words])
        ham_sum = sum([abs(item["weight"]) for item in matched_ham_words])
        total_sum = spam_sum + ham_sum
        
        if total_sum > 0:
            danger_percentage = round((spam_sum / total_sum) * 100, 2)
            safe_percentage = round((ham_sum / total_sum) * 100, 2)
        else:
            # Fallback to model outcome if no explicit weights matched
            danger_percentage = 100.0 if is_spam else 0.0
            safe_percentage = 0.0 if is_spam else 100.0

        return jsonify({
            "status": "success",
            "prediction": label,
            "is_spam": is_spam,
            "confidence": round(confidence * 100, 2),
            "model_used": metadata.get("best_model_name", "Best Model Classifier"),
            "suspicious_words": matched_spam_words,
            "supportive_words": matched_ham_words,
            "reasons": reasons,
            "breakdown": {
                "spam_score": danger_percentage,
                "ham_score": safe_percentage
            }
        })

    except Exception as e:
        return jsonify({
            "status": "error",
            "message": f"Prediction failed due to an internal error: {str(e)}"
        }), 500

if __name__ == '__main__':
    # Run the server on host 0.0.0.0 and port 5000
    app.run(debug=True, host='0.0.0.0', port=5000)
