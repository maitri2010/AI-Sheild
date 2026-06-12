import os
import re
import json
import pickle
import requests
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns

from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.linear_model import LogisticRegression
from sklearn.svm import SVC
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, confusion_matrix

# Ensure folders exist
os.makedirs("dataset", exist_ok=True)
os.makedirs("models", exist_ok=True)
os.makedirs("static/images", exist_ok=True)

# Define robust stopwords fallback
try:
    import nltk
    from nltk.corpus import stopwords
    nltk.download('stopwords', quiet=True)
    STOPWORDS = set(stopwords.words('english'))
    print("NLTK stopwords loaded successfully.")
except Exception as e:
    print(f"NLTK stopwords download failed ({e}), using fallback list.")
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

def download_dataset():
    """Downloads the spam emails dataset from raw GitHub URL if it doesn't exist locally."""
    dataset_path = os.path.join("dataset", "spam_dataset.csv")
    if os.path.exists(dataset_path):
        print(f"Dataset already exists at {dataset_path}.")
        return dataset_path

    url = "https://raw.githubusercontent.com/OmkarPathak/Playing-with-datasets/master/Email%20Spam%20Filtering/emails.csv"
    print(f"Downloading dataset from: {url} ...")
    try:
        response = requests.get(url, timeout=30)
        response.raise_for_status()
        with open(dataset_path, "wb") as f:
            f.write(response.content)
        print(f"Dataset downloaded and saved to {dataset_path}")
        return dataset_path
    except Exception as e:
        print(f"Error downloading dataset: {e}")
        # Create a small dummy dataset in case of network issues so the project can still build and run
        print("Creating a sample dataset to guarantee training pipeline runs...")
        sample_data = {
            'text': [
                "Subject: Urgent: Claim your £1000 prize now! Text PRIZE to 88910 to claim. Free entry.",
                "Subject: Hey, are we still meeting for lunch at 1 PM today? Let me know.",
                "Subject: Get rich quick! Guaranteed returns of 500% in 1 week. Sign up now.",
                "Subject: Can you send me the report by the end of the day? Thanks, Boss.",
                "Subject: Click here to claim your free coupon for Amazon. Limited offer!",
                "Subject: Hi John, just wanted to check if you reviewed the presentation slide.",
                "Subject: Congratulations! You have been selected for a free cruise vacation.",
                "Subject: Re: Meeting reschedule. How about tomorrow morning instead?",
                "Subject: Make money working from home! No experience required. Start today.",
                "Subject: Thanks for the feedback on the design. I will update the layout."
            ] * 20,  # duplicate to make a small corpus
            'spam': [1, 0, 1, 0, 1, 0, 1, 0, 1, 0] * 20
        }
        df_sample = pd.DataFrame(sample_data)
        df_sample.to_csv(dataset_path, index=False)
        print(f"Fallback sample dataset saved to {dataset_path}")
        return dataset_path

def clean_text(text):
    """Cleans raw text by converting to lowercase, removing punctuation/special chars/stopwords."""
    if not isinstance(text, str):
        return ""
    
    # Convert to lowercase
    text = text.lower()
    
    # Remove standard 'subject:' prefix that commonly occurs in email datasets
    if text.startswith("subject:"):
        text = text[len("subject:"):].strip()
        
    # Remove punctuation, numbers and special characters, keep letters and spaces
    text = re.sub(r'[^a-zA-Z\s]', '', text)
    
    # Tokenize
    words = text.split()
    
    # Remove stopwords
    words = [w for w in words if w not in STOPWORDS and len(w) > 1]
    
    return " ".join(words)

def main():
    # 1. Get Dataset
    dataset_path = download_dataset()
    df = pd.read_csv(dataset_path)
    
    print("\nDataset Info:")
    print(f"Shape: {df.shape}")
    print(df.head(3))
    print(f"Spam vs Ham distribution:\n{df['spam'].value_counts()}")

    # 2. Clean and preprocess data
    print("\nPreprocessing text data...")
    df['cleaned_text'] = df['text'].apply(clean_text)
    
    # Remove empty rows after cleaning if any
    df = df[df['cleaned_text'] != '']
    
    X = df['cleaned_text']
    y = df['spam']

    # 3. Train-test split
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
    print(f"Training sample size: {X_train.shape[0]}")
    print(f"Testing sample size: {X_test.shape[0]}")

    # 4. Feature Extraction using TF-IDF Vectorization
    print("Vectorizing text using TF-IDF...")
    vectorizer = TfidfVectorizer(max_features=5000, ngram_range=(1, 2))
    X_train_vec = vectorizer.fit_transform(X_train)
    X_test_vec = vectorizer.transform(X_test)

    # 5. Define ML Models
    models = {
        "Naive Bayes": MultinomialNB(),
        "Logistic Regression": LogisticRegression(max_iter=1000, random_state=42),
        "Support Vector Machine": SVC(kernel='linear', probability=True, random_state=42),
        "Random Forest": RandomForestClassifier(n_estimators=100, random_state=42)
    }

    # Dictionary to hold metrics
    results = {}
    
    # 6. Train and evaluate
    print("\nTraining and evaluating models...")
    for name, model in models.items():
        print(f"Training {name}...")
        model.fit(X_train_vec, y_train)
        y_pred = model.predict(X_test_vec)
        
        # Calculate metrics
        accuracy = accuracy_score(y_test, y_pred)
        precision = precision_score(y_test, y_pred, zero_division=0)
        recall = recall_score(y_test, y_pred, zero_division=0)
        f1 = f1_score(y_test, y_pred, zero_division=0)
        
        results[name] = {
            "Accuracy": accuracy,
            "Precision": precision,
            "Recall": recall,
            "F1-score": f1,
            "model_object": model
        }
        
        print(f"  Accuracy : {accuracy:.4f}")
        print(f"  Precision: {precision:.4f}")
        print(f"  Recall   : {recall:.4f}")
        print(f"  F1-score : {f1:.4f}")

    # Convert results to DataFrame (excluding the model objects)
    metrics_df = pd.DataFrame({
        name: {k: v for k, v in metrics.items() if k != "model_object"}
        for name, metrics in results.items()
    }).T
    
    print("\nModel Performance Comparison:")
    print(metrics_df)

    # Save metrics data to JSON for the dashboard
    metrics_json = metrics_df.to_dict(orient="index")
    with open("models/metrics.json", "w") as f:
        json.dump(metrics_json, f, indent=4)

    # 7. Model Selection: Select best model based on F1-score
    best_model_name = metrics_df["F1-score"].idxmax()
    best_model_info = results[best_model_name]
    best_model = best_model_info["model_object"]
    print(f"\nBest performing model based on F1-score: {best_model_name}")

    # Save the best model, vectorizer, and configuration using Pickle
    with open("models/best_model.pkl", "wb") as f:
        pickle.dump(best_model, f)
    with open("models/vectorizer.pkl", "wb") as f:
        pickle.dump(vectorizer, f)
        
    metadata = {
        "best_model_name": best_model_name,
        "accuracy": float(best_model_info["Accuracy"]),
        "precision": float(best_model_info["Precision"]),
        "recall": float(best_model_info["Recall"]),
        "f1_score": float(best_model_info["F1-score"])
    }
    with open("models/metadata.json", "w") as f:
        json.dump(metadata, f, indent=4)
        
    # 7.5 Extract feature weights from SVM for frontend keyword highlighting
    print("\nExtracting feature weights from Support Vector Machine...")
    svm_model = results["Support Vector Machine"]["model_object"]
    feature_names = vectorizer.get_feature_names_out()
    
    if hasattr(svm_model.coef_, "toarray"):
        svm_coefs = svm_model.coef_.toarray()[0]
    else:
        svm_coefs = svm_model.coef_[0]
        
    word_weights = {}
    for word, weight in zip(feature_names, svm_coefs):
        # Save non-zero weights
        if abs(weight) > 1e-4:
            word_weights[word] = float(weight)
            
    with open("models/feature_weights.json", "w") as f:
        json.dump(word_weights, f, indent=4)
    print("Saved linear SVM feature weights to 'models/feature_weights.json'.")
    print("Saved best model, vectorizer and metadata to 'models/' directory.")

    # 8. Visualizations
    
    # A. Accuracy and other metrics comparison bar chart
    print("\nGenerating model comparison plot...")
    plt.figure(figsize=(10, 6))
    
    # Melt dataframe for seaborn plotting
    plot_df = metrics_df.reset_index().rename(columns={"index": "Model"})
    melted_df = pd.melt(plot_df, id_vars="Model", var_name="Metric", value_name="Value")
    
    # Style the plot beautifully
    sns.set_theme(style="whitegrid")
    ax = sns.barplot(x="Model", y="Value", hue="Metric", data=melted_df, palette="viridis")
    plt.title("Model Comparison (Accuracy, Precision, Recall, F1-score)", fontsize=14, fontweight='bold', pad=15)
    plt.ylim(0, 1.1)
    plt.xlabel("Machine Learning Algorithm", fontsize=12, labelpad=10)
    plt.ylabel("Score", fontsize=12, labelpad=10)
    plt.legend(bbox_to_anchor=(1.05, 1), loc='upper left', borderaxespad=0.)
    
    # Add values on top of bars
    for p in ax.patches:
        height = p.get_height()
        if height > 0:
            ax.annotate(f'{height:.2f}',
                        (p.get_x() + p.get_width() / 2., height),
                        ha='center', va='bottom',
                        xytext=(0, 3),
                        textcoords='offset points',
                        fontsize=8)
                        
    plt.tight_layout()
    plt.savefig("static/images/model_comparison.png", dpi=300)
    plt.close()

    # B. Confusion Matrix for the best model
    print("Generating confusion matrix plot for the best model...")
    y_pred_best = best_model.predict(X_test_vec)
    cm = confusion_matrix(y_test, y_pred_best)
    
    plt.figure(figsize=(8, 6))
    sns.heatmap(cm, annot=True, fmt="d", cmap="Blues", cbar=False,
                xticklabels=["Not Spam (Ham)", "Spam"],
                yticklabels=["Not Spam (Ham)", "Spam"],
                annot_kws={"size": 14, "weight": "bold"})
    
    plt.title(f"Confusion Matrix - {best_model_name} (Best Model)", fontsize=14, fontweight='bold', pad=15)
    plt.xlabel("Predicted Label", fontsize=12, labelpad=10)
    plt.ylabel("True Label", fontsize=12, labelpad=10)
    plt.tight_layout()
    plt.savefig("static/images/confusion_matrix.png", dpi=300)
    plt.close()
    
    print("Visualizations saved in 'static/images/' directory.")
    print("\nTraining workflow completed successfully!")

if __name__ == "__main__":
    main()
