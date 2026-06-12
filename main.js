// ==========================================================================
// SPAM SHIELD AI - PREMIUM COMMERCIAL FRONTEND CONTROLLER
// ==========================================================================

// Predefined Email Templates
const emailTemplates = {
    spam_money: "Subject: URGENT! YOU HAVE WON £1,000,000 CASH PRIZE!\n\nCongratulations! Your mobile number has been selected as the grand prize winner of £1,000,000 in our international sweepstakes. To claim your cash reward, please reply to this email immediately with your bank details, address, and age. Call 09061701461 to claim your reward. This offer is valid for 48 hours only. Claim code: W31. Free entry.",
    spam_urgent: "Subject: Action Required: Your account has been suspended!\n\nDear customer, we detected unusual login activity on your bank account from an unknown IP address. For your security, your account has been temporarily locked. You must click the link below to verify your identity and restore access immediately: http://phish-secure-verify.net/login. Failure to verify within 24 hours will result in permanent account closure.",
    ham_meeting: "Subject: Agenda for design sync meeting tomorrow\n\nHi Sarah, hope you're doing well. I've scheduled our team design sync for tomorrow at 10:30 AM in Room 3. We'll be reviewing the landing page mockups and discussing user feedback. Please review the slides I sent over yesterday before the meeting. Let me know if that works for everyone.",
    ham_code: "Subject: Code review comments for PR #248\n\nHey Alex, I looked through your implementation of the TF-IDF text clean utility. The code is modular and clean. Just a minor comment: we should add a try-except fallback for NLTK imports in case the user runs this offline. Let me know once you commit the changes so I can merge."
};

// Global References
let chartCompareInstance = null;
let chartFeaturesInstance = null;
let scanHistory = [];
let typingDebounceTimer = null;
let currentScanResult = null; // Stored results context for the chatbot

// Floating Chatbot Audio/Speech States
let isChatAudioMuted = true; // default to muted
let speechRecognitionObj = null;
let isSpeechRecording = false;

// DOM Cache
const emailTextBox = document.getElementById("email-text-box");
const countChars = document.getElementById("count-chars");
const countWords = document.getElementById("count-words");
const countReadability = document.getElementById("count-readability");
const predictBtn = document.getElementById("predict-btn");
const dropZone = document.getElementById("drop-zone");

const liveRiskValue = document.getElementById("live-risk-value");
const liveRiskBar = document.getElementById("live-risk-bar");
const typingIndicatorDot = document.getElementById("typing-indicator-dot");
const typingIndicatorText = document.getElementById("typing-indicator-text");

const resultAwaitingCard = document.getElementById("result-awaiting-card");
const aiAssistantCard = document.getElementById("ai-assistant-card");
const resultDashboardCard = document.getElementById("result-dashboard-card");
const chatMessagesContainer = document.getElementById("chat-messages-container");

const verdictTextLabel = document.getElementById("verdict-text-label");
const verdictShieldBadge = document.getElementById("verdict-shield-badge");
const verdictBannerSaas = document.getElementById("verdict-banner-saas");
const confidencePercentage = document.getElementById("confidence-percentage");
const ringBarConfidence = document.getElementById("ring-bar-confidence");
const dangerScoreVal = document.getElementById("danger-score-val");
const dangerScoreProgress = document.getElementById("danger-score-progress");
const riskLevelBadge = document.getElementById("risk-level-badge");

const actionRecommendationBox = document.getElementById("action-recommendation-box");
const actionIcon = document.getElementById("action-icon");
const actionTextDetail = document.getElementById("action-text-detail");

const reasonsListContainer = document.getElementById("reasons-list-container");
const suspiciousTagsContainer = document.getElementById("suspicious-tags-container");
const termListTitle = document.getElementById("term-list-title");
const highlightViewBox = document.getElementById("highlight-view-box");

const sidebarHistory = document.getElementById("history-sidebar");
const historyListContainer = document.getElementById("history-list-container");
const statTotalScanned = document.getElementById("stat-total-scanned");
const statSpamRate = document.getElementById("stat-spam-rate");
const statSafePercentage = document.getElementById("stat-safe-percentage");
const statRiskIndex = document.getElementById("stat-risk-index");

const toastEl = document.getElementById("app-toast");
const toastTextContent = document.getElementById("toast-text-content");
const toastIconType = document.getElementById("toast-icon-type");

// Floating Chat window caches
const chatbotWindow = document.getElementById("chatbot-window");
const chatbotInputBox = document.getElementById("chatbot-input-box");
const chatbotThread = document.getElementById("chatbot-thread");
const chatbotHeader = document.getElementById("chatbot-header");
const chatAudioIcon = document.getElementById("chat-audio-icon");
const chatMicIcon = document.getElementById("chat-mic-icon");

// ==========================================================================
// SYSTEM LIFECYCLE INITIALIZER
// ==========================================================================
document.addEventListener("DOMContentLoaded", () => {
    // 1. Setup Theme from storage
    const savedTheme = localStorage.getItem("theme") || "dark";
    applyTheme(savedTheme);

    // 2. Load History from storage
    loadHistoryFromStorage();

    // 3. Render charts
    initializeCharts();

    // 4. Reset Editor State
    handleInputCounts();

    // 5. Initialize Draggable Chat Window
    makeElementDraggable(chatbotWindow, chatbotHeader);
});

// ==========================================================================
// DUAL THEME CONTROLLER
// ==========================================================================
function applyTheme(theme) {
    const body = document.body;
    const themeIcon = document.getElementById("theme-icon");

    if (theme === "light") {
        body.classList.remove("dark");
        body.classList.add("light-mode");
        if (themeIcon) themeIcon.className = "fa-solid fa-sun text-amber-500";
    } else {
        body.classList.remove("light-mode");
        body.classList.add("dark");
        if (themeIcon) themeIcon.className = "fa-solid fa-moon text-cyan-400";
    }
}

function toggleTheme() {
    const isLight = document.body.classList.contains("light-mode");
    const newTheme = isLight ? "dark" : "light";
    localStorage.setItem("theme", newTheme);
    applyTheme(newTheme);
    
    // Re-render charts with correct color themes
    initializeCharts();

    // Redraw risk gauge if active
    if (!resultDashboardCard.classList.contains("hidden")) {
        const score = parseFloat(dangerScoreVal.textContent);
        drawRiskGauge(score);
    }
}

// ==========================================================================
// WORKSPACE TAB NAVIGATORS
// ==========================================================================
function switchMainTab(tabId) {
    // Toggle links
    document.querySelectorAll(".workspace-tabs .tab-btn").forEach(btn => btn.classList.remove("active"));
    document.getElementById(`tab-btn-${tabId}`).classList.add("active");

    // Toggle panes
    document.querySelectorAll(".tab-pane").forEach(pane => pane.classList.remove("active"));
    document.getElementById(`tab-content-${tabId}`).classList.add("active");

    // Force Charts resize on show
    if (tabId === "analytics") {
        setTimeout(() => {
            if (chartCompareInstance) chartCompareInstance.resize();
            if (chartFeaturesInstance) chartFeaturesInstance.resize();
        }, 100);
    }
}

function scrollToClassifier() {
    switchMainTab("scanner");
    const section = document.getElementById("classifier-section");
    if (section) {
        section.scrollIntoView({ behavior: 'smooth' });
    }
}

function toggleDropdown(dropdownId) {
    const el = document.getElementById(dropdownId);
    el.classList.toggle("hidden");
    
    const closeListener = (e) => {
        if (!e.target.closest("#sample-dropdown-btn")) {
            el.classList.add("hidden");
            document.removeEventListener("click", closeListener);
        }
    };
    document.addEventListener("click", closeListener);
}

// ==========================================================================
// REAL-TIME INPUT OBSERVER & READABILITY INDEX
// ==========================================================================
function handleInputCounts() {
    const text = emailTextBox.value;
    const chars = text.length;
    const words = text.trim() === "" ? 0 : text.trim().split(/\s+/).filter(w => w.length > 0).length;

    countChars.textContent = chars.toLocaleString();
    countWords.textContent = words.toLocaleString();

    // Live Readability calculation
    const readability = calculateReadability(text);
    countReadability.textContent = readability;

    // Auto-grow textarea height
    emailTextBox.style.height = 'auto';
    emailTextBox.style.height = Math.min(Math.max(emailTextBox.scrollHeight, 220), 400) + 'px';

    predictBtn.disabled = (chars < 10);
    return chars;
}

function calculateReadability(text) {
    if (!text || text.trim().length < 10) return 100;
    
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0).length || 1;
    const words = text.trim().split(/\s+/).filter(w => w.length > 0).length || 1;
    
    // Estimate syllables via vowel matches
    const syllables = (text.match(/[aeiouy]/gi) || []).length || 1;
    
    // Flesch Reading Ease Formula
    let score = 206.835 - 1.015 * (words / sentences) - 84.6 * (syllables / words);
    return Math.max(0, Math.min(100, Math.round(score)));
}

// Debounced typing updates
function onKeystrokeInput() {
    const chars = handleInputCounts();
    clearTimeout(typingDebounceTimer);

    if (chars < 10) {
        liveRiskBar.style.width = "0%";
        liveRiskValue.textContent = "0%";
        updateTypingIndicator("Idle", "bg-slate-500");
        return;
    }

    updateTypingIndicator("Typing...", "bg-cyan-500 animate-ping");

    // Debounce predict request by 450ms
    typingDebounceTimer = setTimeout(() => {
        updateTypingIndicator("Analyzing...", "bg-indigo-500");
        
        executePredictQuery(emailTextBox.value, (success, data) => {
            if (success) {
                const spamScore = data.breakdown.spam_score;
                liveRiskValue.textContent = `${spamScore}%`;
                liveRiskBar.style.width = `${spamScore}%`;
                
                if (spamScore < 25) {
                    liveRiskBar.className = "h-full bg-emerald-500 transition-all duration-300";
                    updateTypingIndicator("Low Risk", "bg-emerald-500");
                } else if (spamScore < 60) {
                    liveRiskBar.className = "h-full bg-amber-400 transition-all duration-300";
                    updateTypingIndicator("Medium Risk", "bg-amber-500");
                } else {
                    liveRiskBar.className = "h-full bg-rose-500 transition-all duration-300";
                    updateTypingIndicator("High Risk", "bg-rose-500 animate-pulse");
                }
            } else {
                updateTypingIndicator("Error", "bg-rose-500");
            }
        });
    }, 450);
}

function updateTypingIndicator(state, dotClass) {
    typingIndicatorText.textContent = state;
    typingIndicatorDot.className = `w-1.5 h-1.5 rounded-full ${dotClass}`;
}

function loadEmailSample(sampleType) {
    if (emailTemplates[sampleType]) {
        emailTextBox.value = emailTemplates[sampleType];
        handleInputCounts();
        
        // Trigger predict directly
        onKeystrokeInput();
        showToast("Sample Loaded", "Predefined email template loaded.", "success");
    }
}

function resetClassifierState() {
    emailTextBox.value = "";
    handleInputCounts();
    liveRiskBar.style.width = "0%";
    liveRiskValue.textContent = "0%";
    updateTypingIndicator("Idle", "bg-slate-500");

    resultAwaitingCard.classList.remove("hidden");
    resultDashboardCard.classList.add("hidden");
    aiAssistantCard.classList.remove("hidden");
    
    // Clear chat logs in the workspace assistant back to welcome
    chatMessagesContainer.innerHTML = `
        <div class="chat-bubble bot-bubble flex gap-2.5 max-w-[85%] items-start animate-fade-in">
            <div class="text-[10px] text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded-full bg-indigo-600/5">System</div>
            <div class="bubble-content bg-slate-900 border border-slate-800/50 rounded-2xl rounded-tl-none p-3 text-xs text-slate-300 leading-relaxed shadow-sm">
                Greetings! I am your real-time email security auditor. Drop a file, paste copy, or write in the editor. I will analyze attributions and log risk indexes automatically.
            </div>
        </div>`;
}

// Paste clipboard content
async function pasteFromClipboard() {
    try {
        const text = await navigator.clipboard.readText();
        if (text) {
            emailTextBox.value = text;
            handleInputCounts();
            onKeystrokeInput();
            showToast("Clipboard", "Text pasted from clipboard.", "info");
        } else {
            showToast("Clipboard", "Clipboard is empty.", "warning");
        }
    } catch (err) {
        showToast("Error", "Clipboard access blocked. Please paste manually.", "danger");
    }
}

// ==========================================================================
// DRAG & DROP FILE LOADING
// ==========================================================================
function handleDragOver(e) { e.preventDefault(); dropZone.classList.add("dragover"); }
function handleDragLeave(e) { e.preventDefault(); dropZone.classList.remove("dragover"); }
function handleDrop(e) {
    e.preventDefault();
    dropZone.classList.remove("dragover");
    if (e.dataTransfer.files.length > 0) readFile(e.dataTransfer.files[0]);
}
function handleFileSelect(e) {
    if (e.target.files.length > 0) readFile(e.target.files[0]);
}

function readFile(file) {
    if (!file.name.endsWith(".txt") && file.type !== "text/plain") {
        showToast("File Error", "Unsupported format. Only plain text (.txt) files are supported.", "danger");
        return;
    }
    if (file.size > 50 * 1024) {
        showToast("File Error", "File size exceeds limit of 50KB.", "danger");
        return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        emailTextBox.value = e.target.result;
        handleInputCounts();
        onKeystrokeInput();
        showToast("File Loaded", `Loaded "${file.name}" successfully.`, "success");
    };
    reader.readAsText(file);
}

// ==========================================================================
// API PREDICT DISPATCH
// ==========================================================================
async function executePredictQuery(emailText, callback) {
    try {
        const response = await fetch("/predict", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email_text: emailText })
        });
        const data = await response.json();
        if (response.ok && data.status === "success") {
            callback(true, data);
        } else {
            callback(false, data.message || "Classification failed.");
        }
    } catch (err) {
        callback(false, "Connection error: Failed to contact Flask server.");
    }
}

// ==========================================================================
// SYNCHRONIZED SCANNERS & ASSISTANT PANEL TIMELINES
// ==========================================================================
function startScanner() {
    const text = emailTextBox.value.trim();
    if (text.length < 10) {
        showToast("Input Error", "Please input at least 10 characters before running audit.", "warning");
        return;
    }

    // Toggle layouts
    resultDashboardCard.classList.add("hidden");
    resultAwaitingCard.classList.add("hidden");
    aiAssistantCard.classList.remove("hidden");

    // Clear chatbot logs back to start
    chatMessagesContainer.innerHTML = "";
    postChatBubble("System", "Initializing security classification sequence...");

    // Automatically open floating chatbot if hidden to sync experience
    if (chatbotWindow.classList.contains("hidden")) {
        toggleChatWindow();
    }
    
    // Clear chat window thread and sync stages
    chatbotThread.innerHTML = "";
    postFloatingChatBubble("System", "Initializing email audit sequence...");

    // Stepper delay loops
    setTimeout(() => {
        postChatBubble("Shield AI", "Cleaning textual markers and removing common stopwords...");
        postFloatingChatBubble("Shield AI", "Cleaning textual markers and removing common stopwords...");
        
        setTimeout(() => {
            postChatBubble("Shield AI", "Converting corpus to TF-IDF vector features (5,000 attributions)...");
            postFloatingChatBubble("Shield AI", "Converting corpus to TF-IDF vector features (5,000 attributions)...");
            
            setTimeout(() => {
                postChatBubble("Shield AI", "Querying Support Vector Machine probability predictions...");
                postFloatingChatBubble("Shield AI", "Querying Support Vector Machine probability predictions...");
                
                executeClassificationRequest(text);
            }, 600);
        }, 650);
    }, 500);
}

function postChatBubble(sender, message) {
    const bubble = document.createElement("div");
    bubble.className = "chat-bubble bot-bubble flex gap-2.5 max-w-[85%] items-start";
    const isSystem = sender === "System";
    
    bubble.innerHTML = `
        <div class="text-[10px] ${isSystem ? 'text-indigo-400 bg-indigo-600/5 border border-indigo-500/20' : 'text-cyan-400 bg-cyan-600/5 border border-cyan-500/20'} px-2 py-0.5 rounded-full">${sender}</div>
        <div class="bubble-content bg-slate-900 border border-slate-800/50 rounded-2xl rounded-tl-none p-3 text-xs text-slate-300 leading-relaxed shadow-sm">
            ${message}
        </div>
    `;
    chatMessagesContainer.appendChild(bubble);
    chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight;
}

async function executeClassificationRequest(text) {
    const typingLoader = document.getElementById("assistant-typing-dot");
    typingLoader.classList.remove("hidden");

    executePredictQuery(text, (success, data) => {
        typingLoader.classList.add("hidden");

        if (success) {
            postChatBubble("Shield AI", `Analysis complete. Classification verdict: ${data.prediction} (${data.confidence}% confidence).`);
            
            // Generate conversational summary report for floating chatbot
            const summaryReport = `**Analysis Complete!** Here is what I found:
            <div class="edu-card">
                <ul class="text-xs space-y-1 text-slate-300 pl-0 list-none m-0">
                    <li>• **Verdict**: ${data.prediction}</li>
                    <li>• **Spam Probability**: ${data.breakdown.spam_score}%</li>
                    <li>• **Confidence Score**: ${data.confidence}%</li>
                    <li>• **Suspicious Words**: ${data.suspicious_words.length}</li>
                </ul>
            </div>
            **Recommendation**: ${data.is_spam ? 'Do not click links or reply. Move this email to your spam folder.' : 'Safe. Approved for standard inbox delivery.'}`;
            
            postFloatingChatBubble("Shield AI", summaryReport);
            speakText(`Analysis complete. The email is classified as ${data.prediction}.`);

            setTimeout(() => {
                aiAssistantCard.classList.add("hidden");
                resultDashboardCard.classList.remove("hidden");
                
                renderResultsReport(text, data);
                
                // Persist locally
                saveToHistory(text, data);
            }, 800);
        } else {
            postChatBubble("System", `Error encountered: ${data}`);
            postFloatingChatBubble("System", `Error encountered: ${data}`);
            showToast("API Error", data, "danger");
        }
    });
}

// ==========================================================================
// RENDER DETAILED REPORT DASHBOARD
// ==========================================================================
function renderResultsReport(rawText, data) {
    // Save current scan globally for chatbot context
    currentScanResult = data;

    // 1. Verdict Headers
    verdictTextLabel.textContent = data.prediction;
    
    if (data.is_spam) {
        verdictBannerSaas.className = "verdict-banner-saas spam mb-4 flex items-center justify-between p-4 rounded-xl border border-rose-500/20";
        verdictShieldBadge.className = "verdict-shield-badge w-11 h-11 rounded-full flex items-center justify-center text-xl shadow bg-rose-600/10 text-rose-400 border border-rose-500/30";
        verdictShieldBadge.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i>';
    } else {
        verdictBannerSaas.className = "verdict-banner-saas ham mb-4 flex items-center justify-between p-4 rounded-xl border border-emerald-500/20";
        verdictShieldBadge.className = "verdict-shield-badge w-11 h-11 rounded-full flex items-center justify-center text-xl shadow bg-emerald-600/10 text-emerald-400 border border-emerald-500/30";
        verdictShieldBadge.innerHTML = '<i class="fa-solid fa-circle-check"></i>';
    }

    // 2. Circular confidence progress circle
    confidencePercentage.textContent = `${data.confidence}%`;
    const offsetVal = 213.63 - (data.confidence / 100) * 213.63; // 2 * PI * 34 = 213.63
    ringBarConfidence.style.strokeDashoffset = offsetVal;
    ringBarConfidence.style.stroke = data.is_spam ? "var(--danger)" : "var(--success)";

    // 3. Danger score gauge canvas drawing
    const dangerScore = data.breakdown.spam_score;
    dangerScoreVal.textContent = `${dangerScore}%`;
    dangerScoreProgress.style.width = `${dangerScore}%`;
    drawRiskGauge(dangerScore);

    // Risk levels & actions recommendation
    if (dangerScore < 25) {
        riskLevelBadge.className = "badge font-bold bg-emerald-600/15 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded";
        riskLevelBadge.textContent = "LOW RISK";
        
        actionRecommendationBox.className = "action-alert-box p-3 rounded-xl border mb-4 text-xs flex gap-2.5 items-start bg-emerald-600/5 border-emerald-500/20 text-emerald-300";
        actionIcon.className = "fa-solid fa-shield-halved text-emerald-400 mt-0.5";
        actionTextDetail.textContent = "Approved delivery. The message has a low threat profile. Safe to reply and keep in standard inbox.";
    } else if (dangerScore < 60) {
        riskLevelBadge.className = "badge font-bold bg-amber-600/15 text-amber-400 border border-amber-500/30 px-2 py-0.5 rounded";
        riskLevelBadge.textContent = "MEDIUM RISK";
        
        actionRecommendationBox.className = "action-alert-box p-3 rounded-xl border mb-4 text-xs flex gap-2.5 items-start bg-amber-600/5 border-amber-500/20 text-amber-300";
        actionIcon.className = "fa-solid fa-circle-exclamation text-amber-400 mt-0.5";
        actionTextDetail.textContent = "Caution advised. Unverified promotional links or commercial words detected. Verify sender signature before opening attachments.";
    } else {
        riskLevelBadge.className = "badge font-bold bg-rose-600/15 text-rose-400 border border-rose-500/30 px-2 py-0.5 rounded";
        riskLevelBadge.textContent = "HIGH RISK";
        
        actionRecommendationBox.className = "action-alert-box p-3 rounded-xl border mb-4 text-xs flex gap-2.5 items-start bg-rose-600/5 border-rose-500/20 text-rose-300";
        actionIcon.className = "fa-solid fa-ban text-rose-400 mt-0.5";
        actionTextDetail.textContent = "Threat Alert: Unsolicited financial or urgent urgency markers isolated. Do NOT click links or supply personal details. Move to Spam folder.";
    }

    // 4. Attribution explanations
    reasonsListContainer.innerHTML = "";
    data.reasons.forEach(reason => {
        const li = document.createElement("li");
        li.textContent = reason;
        reasonsListContainer.appendChild(li);
    });

    // 5. Highlight words view
    highlightViewBox.innerHTML = safeHighlightWords(rawText, data.suspicious_words, data.supportive_words);

    // 6. Keyword tags list
    suspiciousTagsContainer.innerHTML = "";
    if (data.is_spam) {
        termListTitle.innerHTML = '<i class="fa-solid fa-exclamation-triangle mr-1"></i> Isolated Spam Terms';
        termListTitle.className = "text-[10px] text-rose-400 uppercase font-bold tracking-wider mb-2";
        
        if (data.suspicious_words.length === 0) {
            suspiciousTagsContainer.innerHTML = '<span class="text-brand-muted text-xs">No explicit spam-term weights attributes.</span>';
        } else {
            data.suspicious_words.forEach(item => {
                const tag = document.createElement("span");
                tag.className = "keyword-badge-tag spam-tag text-slate-200 text-xs";
                tag.innerHTML = `<strong>${item.word}</strong> <span class="text-rose-400 text-[10px]">(+${item.weight.toFixed(2)})</span>`;
                suspiciousTagsContainer.appendChild(tag);
            });
        }
    } else {
        termListTitle.innerHTML = '<i class="fa-solid fa-heart-circle-check mr-1"></i> Supportive Ham Terms';
        termListTitle.className = "text-[10px] text-emerald-400 uppercase font-bold tracking-wider mb-2";
        
        if (data.supportive_words.length === 0) {
            suspiciousTagsContainer.innerHTML = '<span class="text-brand-muted text-xs">No explicit ham-term weights attributes.</span>';
        } else {
            data.supportive_words.forEach(item => {
                const tag = document.createElement("span");
                tag.className = "keyword-badge-tag ham-tag text-slate-200 text-xs";
                tag.innerHTML = `<strong>${item.word}</strong> <span class="text-emerald-400 text-[10px]">(${item.weight.toFixed(2)})</span>`;
                suspiciousTagsContainer.appendChild(tag);
            });
        }
    }

    // GSAP staggered reveal
    gsap.fromTo("#result-dashboard-card", 
        { opacity: 0, y: 15 }, 
        { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" }
    );
}

// Token-based highlight
function safeHighlightWords(text, spamTerms, hamTerms) {
    const spamMap = new Map();
    spamTerms.forEach(item => spamMap.set(item.word.toLowerCase(), item.weight));
    const hamMap = new Map();
    hamTerms.forEach(item => hamMap.set(item.word.toLowerCase(), item.weight));

    let escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    let tokens = escaped.split(/(\b[a-zA-Z]+\b)/g);

    for (let i = 0; i < tokens.length; i++) {
        let lower = tokens[i].toLowerCase();
        if (spamMap.has(lower)) {
            let weight = spamMap.get(lower);
            tokens[i] = `<span class="highlight-spam" title="Linear SVM Attributions weight: +${weight.toFixed(3)}">${tokens[i]}</span>`;
        } else if (hamMap.has(lower)) {
            let weight = hamMap.get(lower);
            tokens[i] = `<span class="highlight-ham" title="Linear SVM Attributions weight: ${weight.toFixed(3)}">${tokens[i]}</span>`;
        }
    }
    return tokens.join("");
}

// ==========================================================================
// DYNAMIC NEEDLE GAUGE (HTML5 CANVAS DRAWING)
// ==========================================================================
function drawRiskGauge(score) {
    const canvas = document.getElementById("canvas-risk-gauge");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const cx = canvas.width / 2;
    const cy = canvas.height - 5;
    const r = canvas.width / 2 - 10;
    
    const isLight = document.body.classList.contains("light-mode");
    const trackColor = isLight ? "#e2e8f0" : "rgba(255,255,255,0.06)";
    const needleColor = isLight ? "#1e293b" : "#ffffff";

    // Track arc
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI, 2 * Math.PI, false);
    ctx.strokeStyle = trackColor;
    ctx.lineWidth = 8;
    ctx.stroke();
    
    // Green segment
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI, Math.PI + (Math.PI * 0.25), false);
    ctx.strokeStyle = "rgba(16, 185, 129, 0.4)";
    ctx.lineWidth = 8;
    ctx.stroke();
    
    // Yellow segment
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI + (Math.PI * 0.25), Math.PI + (Math.PI * 0.6), false);
    ctx.strokeStyle = "rgba(245, 158, 11, 0.4)";
    ctx.lineWidth = 8;
    ctx.stroke();

    // Red segment
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI + (Math.PI * 0.6), 2 * Math.PI, false);
    ctx.strokeStyle = "rgba(244, 63, 94, 0.4)";
    ctx.lineWidth = 8;
    ctx.stroke();

    // Needle indicator
    const angle = Math.PI + (score / 100) * Math.PI;
    const needleLength = r - 5;
    const nx = cx + needleLength * Math.cos(angle);
    const ny = cy + needleLength * Math.sin(angle);
    
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(nx, ny);
    ctx.strokeStyle = needleColor;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.stroke();
    
    // Needle center pin
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, 2 * Math.PI, false);
    ctx.fillStyle = needleColor;
    ctx.fill();
}

// ==========================================================================
// LOCAL STORAGE SCAN HISTORY & STATISTICS
// ==========================================================================
function loadHistoryFromStorage() {
    scanHistory = JSON.parse(localStorage.getItem("spam_shield_saas_history") || "[]");
    renderHistoryList();
    updateHistoryStats();
}

function saveToHistory(text, data) {
    const preview = text.replace(/[\n\r]+/g, " ").substring(0, 45) + (text.length > 45 ? "..." : "");
    const historyItem = {
        id: Date.now(),
        text: text,
        preview: preview,
        prediction: data.prediction,
        isSpam: data.is_spam,
        confidence: data.confidence,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        rawResult: data
    };

    scanHistory.unshift(historyItem);
    if (scanHistory.length > 50) {
        scanHistory.pop();
    }

    localStorage.setItem("spam_shield_saas_history", JSON.stringify(scanHistory));
    renderHistoryList();
    updateHistoryStats();
}

function renderHistoryList() {
    if (!historyListContainer) return;
    
    if (scanHistory.length === 0) {
        historyListContainer.innerHTML = `
            <div class="empty-history text-center text-brand-muted py-8 opacity-60">
                <i class="fa-regular fa-folder-open text-3xl mb-2.5 block"></i>
                <span class="text-xs">No analysis history found</span>
            </div>`;
        return;
    }

    historyListContainer.innerHTML = "";
    scanHistory.forEach(item => {
        const wrapper = document.createElement("div");
        wrapper.className = `history-item ${item.isSpam ? 'spam' : 'ham'}`;
        wrapper.onclick = (e) => {
            if (e.target.closest(".btn-delete-history")) return;
            loadHistoryItem(item);
        };

        wrapper.innerHTML = `
            <button class="btn-delete-history" onclick="deleteHistoryItem(event, ${item.id})" title="Delete item">
                <i class="fa-solid fa-xmark text-[10px]"></i>
            </button>
            <div class="flex justify-between items-center mb-1">
                <span class="badge ${item.isSpam ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'} text-[10px] px-1.5 py-0.5 rounded font-bold">
                    ${item.prediction}
                </span>
                <span class="text-brand-muted text-[10px]">${item.timestamp}</span>
            </div>
            <p class="text-slate-300 text-xs m-0 truncate max-w-[200px]">${item.preview}</p>
            <span class="text-[10px] text-brand-muted mt-0.5 block">${item.confidence}% confidence</span>
        `;
        historyListContainer.appendChild(wrapper);
    });
}

function loadHistoryItem(item) {
    emailTextBox.value = item.text;
    handleInputCounts();
    
    switchMainTab("scanner");
    
    resultAwaitingCard.classList.add("hidden");
    aiAssistantCard.classList.add("hidden");
    resultDashboardCard.classList.remove("hidden");
    
    renderResultsReport(item.text, item.rawResult);
    showToast("Loaded", "Historical security record loaded.", "info");
}

function deleteHistoryItem(e, id) {
    e.stopPropagation();
    scanHistory = scanHistory.filter(item => item.id !== id);
    localStorage.setItem("spam_shield_saas_history", JSON.stringify(scanHistory));
    renderHistoryList();
    updateHistoryStats();
    showToast("Deleted", "Audit log deleted successfully.", "warning");
}

function clearHistory() {
    if (confirm("Clear all historical records and aggregates?")) {
        scanHistory = [];
        localStorage.removeItem("spam_shield_saas_history");
        renderHistoryList();
        updateHistoryStats();
        showToast("Success", "Scan log list cleared.", "success");
    }
}

function filterHistory() {
    const query = document.getElementById("search-history").value.toLowerCase();
    const items = historyListContainer.getElementsByClassName("history-item");
    
    Array.from(items).forEach((item, index) => {
        const itemObj = scanHistory[index];
        if (itemObj) {
            const matchesText = itemObj.text.toLowerCase().includes(query);
            const matchesPred = itemObj.prediction.toLowerCase().includes(query);
            item.style.display = (matchesText || matchesPred) ? "" : "none";
        }
    });
}

function updateHistoryStats() {
    if (!statTotalScanned || !statSpamRate || !statSafePercentage) return;
    
    const totalCount = scanHistory.length;
    
    // GSAP count up scanned
    gsap.to(statTotalScanned, {
        innerText: totalCount,
        duration: 0.8,
        snap: { innerText: 1 },
        ease: "power2.out"
    });

    if (totalCount === 0) {
        statSpamRate.textContent = "0%";
        statSafePercentage.textContent = "100%";
        statRiskIndex.textContent = "SAFE";
        statRiskIndex.className = "font-outfit font-extrabold text-lg text-emerald-400 mt-1";
        return;
    }

    const spams = scanHistory.filter(item => item.isSpam).length;
    const spamRate = Math.round((spams / totalCount) * 100);
    const safeRate = 100 - spamRate;

    // GSAP count up spam
    gsap.to(statSpamRate, {
        innerText: spamRate,
        duration: 0.8,
        snap: { innerText: 1 },
        ease: "power2.out",
        onUpdate: function() {
            statSpamRate.textContent = Math.round(this.targets()[0].innerText) + "%";
        }
    });

    // GSAP count up safe
    gsap.to(statSafePercentage, {
        innerText: safeRate,
        duration: 0.8,
        snap: { innerText: 1 },
        ease: "power2.out",
        onUpdate: function() {
            statSafePercentage.textContent = Math.round(this.targets()[0].innerText) + "%";
        }
    });

    // Update risk index
    if (spamRate < 20) {
        statRiskIndex.textContent = "SECURE";
        statRiskIndex.className = "font-outfit font-extrabold text-lg text-emerald-400 mt-1";
    } else if (spamRate < 50) {
        statRiskIndex.textContent = "MODERATE";
        statRiskIndex.className = "font-outfit font-extrabold text-lg text-amber-400 mt-1";
    } else {
        statRiskIndex.textContent = "ELEVATED";
        statRiskIndex.className = "font-outfit font-extrabold text-lg text-rose-400 mt-1";
    }
}

function toggleHistorySidebar() {
    sidebarHistory.classList.toggle("show");
}

// ==========================================================================
// INTERACTIVE CHART.JS DATASOURCING
// ==========================================================================
async function initializeCharts() {
    const isLight = document.body.classList.contains("light-mode");
    const textColor = isLight ? "#0f172a" : "#cbd5e1";
    const gridColor = isLight ? "rgba(15, 23, 42, 0.05)" : "rgba(255, 255, 255, 0.04)";

    if (chartCompareInstance) chartCompareInstance.destroy();
    if (chartFeaturesInstance) chartFeaturesInstance.destroy();

    // 1. Model Comparisons
    const canvasCompare = document.getElementById("chart-models-compare");
    if (canvasCompare) {
        try {
            const response = await fetch("/metrics");
            const data = await response.json();
            
            if (response.ok && data.status === "success") {
                const metrics = data.metrics;
                const models = Object.keys(metrics);
                
                const accs = models.map(m => (metrics[m].Accuracy * 100).toFixed(1));
                const precs = models.map(m => (metrics[m].Precision * 100).toFixed(1));
                const recs = models.map(m => (metrics[m].Recall * 100).toFixed(1));
                const f1s = models.map(m => (metrics[m]["F1-score"] * 100).toFixed(1));
                
                const ctx = canvasCompare.getContext("2d");
                chartCompareInstance = new Chart(ctx, {
                    type: "bar",
                    data: {
                        labels: models,
                        datasets: [
                            { label: "Accuracy", data: accs, backgroundColor: "#4f46e5", borderRadius: 4 },
                            { label: "Precision", data: precs, backgroundColor: "#06b6d4", borderRadius: 4 },
                            { label: "Recall", data: recs, backgroundColor: "#f43f5e", borderRadius: 4 },
                            { label: "F1 Score", data: f1s, backgroundColor: "#10b981", borderRadius: 4 }
                        ]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: { labels: { color: textColor, font: { family: "Inter", weight: "500" } } },
                            tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${ctx.raw}%` } }
                        },
                        scales: {
                            x: { grid: { color: gridColor }, ticks: { color: textColor } },
                            y: { grid: { color: gridColor }, ticks: { color: textColor }, min: 80, max: 100 }
                        }
                    }
                });
            }
        } catch (err) {
            console.error("Failed to load metrics charts:", err);
        }
    }

    // 2. SVM Feature attributions
    const canvasFeatures = document.getElementById("chart-feature-importance");
    if (canvasFeatures) {
        try {
            const response = await fetch("/feature-importance");
            const data = await response.json();
            
            if (response.ok && data.status === "success") {
                const topSpam = data.top_spam.slice(0, 8);
                const topHam = data.top_ham.slice(0, 8);
                
                const labels = [...topSpam.map(item => item.word), ...topHam.map(item => item.word)];
                const values = [...topSpam.map(item => item.weight), ...topHam.map(item => item.weight)];
                const colors = [
                    ...topSpam.map(() => "rgba(244, 63, 94, 0.85)"),
                    ...topHam.map(() => "rgba(16, 185, 129, 0.85)")
                ];
                
                const ctx = canvasFeatures.getContext("2d");
                chartFeaturesInstance = new Chart(ctx, {
                    type: "bar",
                    data: {
                        labels: labels,
                        datasets: [{
                            label: "Attribution weight",
                            data: values,
                            backgroundColor: colors,
                            borderRadius: 4
                        }]
                    },
                    options: {
                        indexAxis: 'y',
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: { display: false },
                            tooltip: { callbacks: { label: (ctx) => ` Coefficient: ${ctx.raw > 0 ? '+' : ''}${ctx.raw.toFixed(3)}` } }
                        },
                        scales: {
                            x: { grid: { color: gridColor }, ticks: { color: textColor } },
                            y: { grid: { display: false }, ticks: { color: textColor } }
                        }
                    }
                });
            }
        } catch (err) {
            console.error("Failed to load features importance:", err);
        }
    }
}

// ==========================================================================
// EXPORT PDF & SHARING HANDLERS
// ==========================================================================
function copyVerdictToClipboard() {
    const text = emailTextBox.value;
    const verdict = verdictTextLabel.textContent;
    const confidence = confidencePercentage.textContent;
    const model = document.getElementById("nav-active-model").textContent;
    
    const formatted = `[SPAM SHIELD SECURITY AUDIT REPORT]\nVerdict: ${verdict}\nConfidence: ${confidence}\nModel: ${model}\n\nEmail body preview: "${text.substring(0, 150)}..."`;
    
    navigator.clipboard.writeText(formatted).then(() => {
        showToast("Report Copied", "Formatted analysis copied to clipboard.", "success");
    }).catch(() => {
        showToast("Clipboard Error", "Failed to access clipboard.", "danger");
    });
}

function shareResults() {
    const verdict = verdictTextLabel.textContent;
    const confidence = confidencePercentage.textContent;
    const shareText = `Audit Verdict: ${verdict} (${confidence} confidence) | Checked by SpamShield AI.`;
    
    if (navigator.share) {
        navigator.share({
            title: 'SpamShield AI Security Audit',
            text: shareText,
            url: window.location.href,
        }).then(() => {
            showToast("Shared", "Results shared successfully.", "success");
        }).catch(() => {
            copyShareTextFallback(shareText);
        });
    } else {
        copyShareTextFallback(shareText);
    }
}

function copyShareTextFallback(text) {
    navigator.clipboard.writeText(text).then(() => {
        showToast("Link Copied", "Sharing details copied to clipboard.", "success");
    });
}

function exportReportPDF() {
    const element = document.getElementById("pdf-report-content");
    const opt = {
        margin:       12,
        filename:     `SpamShield_AI_Report_${Date.now()}.pdf`,
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { scale: 2, useCORS: true, logging: false },
        jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };
    
    showToast("PDF Export", "Compiling printable A4 report...", "info");
    
    const headerDiv = document.createElement("div");
    headerDiv.className = "p-4 mb-4 rounded border text-center pdf-only";
    headerDiv.innerHTML = `
        <h2 style="font-family:'Outfit';color:#4f46e5;margin:0 0 5px 0;">SPAM SHIELD SECURE PLATFORM</h2>
        <span style="font-size:12px;color:#94a3b8;">Automated Machine Learning Security Analysis Report</span>
    `;
    
    element.prepend(headerDiv);
    
    html2pdf().from(element).set(opt).save().then(() => {
        headerDiv.remove();
        showToast("Download Complete", "PDF report downloaded.", "success");
    }).catch(err => {
        headerDiv.remove();
        console.error(err);
        showToast("Export Error", "Failed to export report PDF.", "danger");
    });
}

// ==========================================================================
// SYSTEM TOAST NOTIFICATIONS
// ==========================================================================
function showToast(title, body, type = "info") {
    toastTextContent.innerHTML = `<strong>${title}:</strong> ${body}`;
    
    toastEl.className = "toast align-items-center text-white border border-slate-800 rounded-xl shadow-2xl p-3 fixed bottom-4 right-4 max-w-sm pointer-events-auto flex transition-all duration-300";
    toastEl.classList.remove("hidden");
    
    if (type === "success") {
        toastEl.classList.add("bg-slate-900");
        toastIconType.className = "fa-solid fa-circle-check text-emerald-400 text-lg mr-2";
    } else if (type === "warning") {
        toastEl.classList.add("bg-slate-900");
        toastIconType.className = "fa-solid fa-circle-exclamation text-amber-400 text-lg mr-2";
    } else if (type === "danger") {
        toastEl.classList.add("bg-slate-900");
        toastIconType.className = "fa-solid fa-circle-xmark text-rose-400 text-lg mr-2";
    } else {
        toastEl.classList.add("bg-slate-900");
        toastIconType.className = "fa-solid fa-circle-info text-indigo-400 text-lg mr-2";
    }

    setTimeout(() => {
        hideToast();
    }, 4000);
}

function hideToast() {
    toastEl.classList.add("hidden");
}

// ==========================================================================
// FLOATING AI ASSISTANT CHATBOT CONTROLLER
// ==========================================================================

// Draggable Chat Window utility
function makeElementDraggable(el, header) {
    if (!el || !header) return;
    let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
    header.onmousedown = dragMouseDown;
    header.ontouchstart = dragTouchStart;
    
    function dragMouseDown(e) {
        e = e || window.event;
        if (e.target.closest("button")) return;
        e.preventDefault();
        pos3 = e.clientX;
        pos4 = e.clientY;
        document.onmouseup = closeDragElement;
        document.onmousemove = elementDrag;
    }
    
    function dragTouchStart(e) {
        if (e.target.closest("button")) return;
        pos3 = e.touches[0].clientX;
        pos4 = e.touches[0].clientY;
        document.ontouchend = closeDragElement;
        document.ontouchmove = elementTouchDrag;
    }
    
    function elementDrag(e) {
        e = e || window.event;
        e.preventDefault();
        pos1 = pos3 - e.clientX;
        pos2 = pos4 - e.clientY;
        pos3 = e.clientX;
        pos4 = e.clientY;
        
        el.style.top = (el.offsetTop - pos2) + "px";
        el.style.left = (el.offsetLeft - pos1) + "px";
        el.style.bottom = "auto";
        el.style.right = "auto";
    }
    
    function elementTouchDrag(e) {
        pos1 = pos3 - e.touches[0].clientX;
        pos2 = pos4 - e.touches[0].clientY;
        pos3 = e.touches[0].clientX;
        pos4 = e.touches[0].clientY;
        
        el.style.top = (el.offsetTop - pos2) + "px";
        el.style.left = (el.offsetLeft - pos1) + "px";
        el.style.bottom = "auto";
        el.style.right = "auto";
    }
    
    function closeDragElement() {
        document.onmouseup = null;
        document.onmousemove = null;
        document.ontouchend = null;
        document.ontouchmove = null;
    }
}

// Toggle floating chatbot window
function toggleChatWindow() {
    if (chatbotWindow.classList.contains("hidden")) {
        chatbotWindow.classList.remove("hidden");
        setTimeout(() => {
            chatbotWindow.classList.add("active");
            chatbotThread.scrollTop = chatbotThread.scrollHeight;
        }, 20);
    } else {
        chatbotWindow.classList.remove("active");
        setTimeout(() => {
            chatbotWindow.classList.add("hidden");
        }, 250);
    }
}

function minimizeChatWindow() {
    chatbotWindow.classList.toggle("minimized");
}

function maximizeChatWindow() {
    chatbotWindow.classList.toggle("maximized");
    const icon = document.getElementById("chat-resize-icon");
    if (chatbotWindow.classList.contains("maximized")) {
        icon.className = "fa-solid fa-compress";
    } else {
        icon.className = "fa-solid fa-expand";
    }
}

function toggleChatAudio() {
    isChatAudioMuted = !isChatAudioMuted;
    if (isChatAudioMuted) {
        chatAudioIcon.className = "fa-solid fa-volume-xmark";
        showToast("Audio Muted", "AI assistant speech responses disabled.", "warning");
        if (window.speechSynthesis) window.speechSynthesis.cancel();
    } else {
        chatAudioIcon.className = "fa-solid fa-volume-high text-cyan-400";
        showToast("Audio Active", "AI assistant speech responses enabled.", "success");
        speakText("Voice engine active.");
    }
}

// Text-to-speech speak synthesis
function speakText(text) {
    if (isChatAudioMuted || !window.speechSynthesis) return;
    
    window.speechSynthesis.cancel();
    
    // Remove HTML tags & clean speech
    const cleanText = text.replace(/<[^>]*>/g, "").replace(/•/g, "").replace(/\n/g, ". ");
    const utterance = new SpeechSynthesisUtterance(cleanText);
    
    const voices = window.speechSynthesis.getVoices();
    const googleVoice = voices.find(v => v.name.includes("Google US English") || v.name.includes("Microsoft David"));
    if (googleVoice) utterance.voice = googleVoice;
    
    utterance.rate = 1.05;
    window.speechSynthesis.speak(utterance);
}

// Post bubble inside chatbot thread
function postFloatingChatBubble(sender, message, isUser = false) {
    const bubble = document.createElement("div");
    bubble.className = `chat-bubble flex gap-2 max-w-[88%] items-start ${isUser ? 'user-bubble' : 'bot-bubble'}`;
    
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    if (isUser) {
        bubble.innerHTML = `
            <div class="bubble-content bg-slate-900 border border-slate-800/40 rounded-2xl rounded-tr-none p-2.5 text-xs text-slate-200 leading-relaxed shadow-sm">
                ${message}
                <span class="block text-[8px] text-indigo-400 mt-1 text-right">${timeStr}</span>
            </div>
        `;
    } else {
        bubble.innerHTML = `
            <div class="text-[9px] text-indigo-400 bg-indigo-600/5 border border-indigo-500/20 px-1.5 py-0.5 rounded-full">Shield AI</div>
            <div class="bubble-content bg-slate-950 border border-slate-800/50 rounded-2xl rounded-tl-none p-2.5 text-xs text-slate-300 leading-relaxed shadow-sm">
                ${message}
                <span class="block text-[8px] text-brand-muted mt-1">${timeStr}</span>
            </div>
        `;
    }
    
    chatbotThread.appendChild(bubble);
    chatbotThread.scrollTop = chatbotThread.scrollHeight;
}

// Bot typing bubble simulator
function simulateBotResponse(text) {
    const loader = document.createElement("div");
    loader.className = "chat-typing-loader mb-3 flex gap-1 items-center self-start";
    loader.id = "temp-typing-loader";
    loader.innerHTML = '<span class="dot-typing"></span><span class="dot-typing"></span><span class="dot-typing"></span>';
    
    chatbotThread.appendChild(loader);
    chatbotThread.scrollTop = chatbotThread.scrollHeight;

    const delay = Math.min(Math.max(text.length * 4, 600), 1600);
    
    setTimeout(() => {
        const tempLoader = document.getElementById("temp-typing-loader");
        if (tempLoader) tempLoader.remove();
        
        postFloatingChatBubble("Shield AI", text);
        speakText(text);
        
        // Refresh quick action suggestion buttons
        updateSuggestions(text);
    }, delay);
}

function handleChatInputKeyDown(e) {
    if (e.key === "Enter") submitChatQuery();
}

function submitChatQuery() {
    const text = chatbotInputBox.value.trim();
    if (!text) return;
    
    chatbotInputBox.value = "";
    postFloatingChatBubble("User", text, true);
    
    const botResponse = generateExpertResponse(text);
    simulateBotResponse(botResponse);
}

function handleSuggestionClick(choice) {
    postFloatingChatBubble("User", choice, true);
    const botResponse = generateExpertResponse(choice);
    simulateBotResponse(botResponse);
}

// Suggestions selector based on conversational history
function updateSuggestions(lastAnswer) {
    const container = document.getElementById("chatbot-suggestions");
    if (!container) return;
    
    container.innerHTML = "";
    
    const defaults = ["Explain Result", "Why Spam?", "Show Keywords", "Security Tips", "Detect Phishing Signs"];
    let choices = defaults;
    
    if (lastAnswer.includes("phishing") || lastAnswer.includes("Phishing")) {
        choices = ["Security Tips", "Detect Phishing Signs", "Social Engineering", "Explain Result"];
    } else if (lastAnswer.includes("attachment") || lastAnswer.includes("Attachment")) {
        choices = ["Security Tips", "Explain Result", "Analyze Another Email"];
    }
    
    choices.forEach(choice => {
        const btn = document.createElement("button");
        btn.className = "suggestion-chip shrink-0 text-[10px] bg-slate-900 border border-slate-800 text-brand-muted hover:text-white hover:border-slate-600 px-2.5 py-1 rounded-full transition-colors cursor-pointer";
        btn.textContent = choice;
        btn.onclick = () => handleSuggestionClick(choice);
        container.appendChild(btn);
    });
}

// Chatbot conversational knowledge routing
function generateExpertResponse(query) {
    const q = query.toLowerCase();
    
    if (q.includes("explain result") || q.includes("explain check") || q.includes("explain prediction")) {
        if (!currentScanResult) {
            return "You haven't scanned any email yet! Paste your email text in the editor and click 'Scan Email' so I can walk you through the attributions.";
        }
        
        const isSpam = currentScanResult.is_spam;
        if (isSpam) {
            return `My classification audit flagged this email as **Spam** with a confidence of **${currentScanResult.confidence}%**.
            <div class="edu-card">
                <strong class="text-rose-400"><i class="fa-solid fa-triangle-exclamation mr-1"></i> Spam Threat Identified</strong>
                <p class="text-xs mt-1 text-slate-300">This email matched high-risk commercial profiles. Major indicators include matched terms like <em>${currentScanResult.suspicious_words.slice(0, 3).map(w=>w.word).join(", ")}</em>.</p>
            </div>
            Recommendation: Move this message to your spam folder and avoid clicking any links or reply channels.`;
        } else {
            return `My classification audit flagged this email as **Not Spam (Ham)** with a confidence of **${currentScanResult.confidence}%**.
            <div class="edu-card">
                <strong class="text-emerald-400"><i class="fa-solid fa-circle-check mr-1"></i> Safe Correspondence Profile</strong>
                <p class="text-xs mt-1 text-slate-300">The lexical markers correspond to standard personal or business messaging. No urgent call-to-actions, fake sweepstakes, or malicious hyperlinks were found.</p>
            </div>
            Approved for normal delivery.`;
        }
    }
    
    if (q.includes("why spam") || q.includes("why marked as spam") || q.includes("why classified as spam")) {
        if (!currentScanResult) {
            return "To evaluate why an email is spam, please load a text and run a scan first.";
        }
        if (!currentScanResult.is_spam) {
            return "This email was actually classified as **Not Spam (Ham)**. It has a low spam risk score of " + currentScanResult.breakdown.spam_score + "%.";
        }
        
        const termsList = currentScanResult.suspicious_words.slice(0, 5).map(w => `"${w.word}" (+${w.weight.toFixed(2)})`).join(", ");
        return `This email is classified as spam due to structural and word coefficients:
        <ul class="reasons-list text-xs space-y-1 mt-1 text-slate-300">
            <li><strong>Keyword Weights</strong>: High-risk indicators match words like: ${termsList}.</li>
            <li><strong>Reasoning Checklist</strong>: ${currentScanResult.reasons.join(" ")}</li>
        </ul>`;
    }
    
    if (q.includes("suspicious keyword") || q.includes("show keywords") || q.includes("isolated terms")) {
        if (!currentScanResult) {
            return "Please run a scan first to inspect suspicious keywords.";
        }
        const terms = currentScanResult.is_spam ? currentScanResult.suspicious_words : currentScanResult.supportive_words;
        if (terms.length === 0) {
            return "No specific indicator weights were recorded in this email.";
        }
        const formattedList = terms.slice(0, 8).map(w => `• **${w.word}**: weight is ${w.weight > 0 ? '+' : ''}${w.weight.toFixed(3)}`).join("\n");
        return `Here are the top contributing words in this email according to the Linear SVM classifier model:
        
${formattedList}`;
    }
    
    if (q.includes("confidence score") || q.includes("why high confidence")) {
        if (!currentScanResult) {
            return "Confidence scores are generated dynamically after scans. Perform a scan to check.";
        }
        return `The confidence score of **${currentScanResult.confidence}%** represents the classifier's spatial distance from the decision boundary.
        
Because this email features multiple strong lexical weights that belong clearly to either spam templates or conversational profiles, the model is highly certain about its prediction.`;
    }

    if (q.includes("safe to open") || q.includes("is it safe")) {
        if (!currentScanResult) {
            return "Please run a scan on the email text first, and I will evaluate if it's safe to open.";
        }
        if (currentScanResult.is_spam) {
            return "I recommend treating this email with **extreme caution**. Do not open attachments, click links, or reply. High threat probability (**" + currentScanResult.breakdown.spam_score + "%** spam score).";
        }
        return "Based on my analysis, this email does not show typical spam or phishing patterns. It appears safe to open and interact with.";
    }

    if (q.includes("what should i do") || q.includes("recommendation") || q.includes("what to do")) {
        if (!currentScanResult) {
            return "Once you scan an email, I will provide actionable directives here.";
        }
        return currentScanResult.is_spam 
            ? "⚠️ **Directive**: Move to spam folder. Mark sender as blocked. Do not open any attachments."
            : "✔️ **Directive**: Move to inbox. Safe for normal replies and attachments interaction.";
    }

    // Educational knowledge blocks
    if (q.includes("phishing") || q.includes("phishing signs")) {
        return `**Phishing** is a cyber attack where scammers masquerade as trusted entities (banks, Netflix, bosses) to steal passwords or credit cards.
        <div class="edu-card">
            <strong class="text-rose-400"><i class="fa-solid fa-shield-cat mr-1"></i> Key Phishing Signals:</strong>
            <ul class="text-xs space-y-1 mt-1 text-slate-300 ps-3 list-disc">
                <li><strong>Urgent Deadlines</strong>: "Verify account within 24h or it will close."</li>
                <li><strong>Suspicious Links</strong>: Links disguised to look real (e.g., netfIix.com instead of netflix.com).</li>
                <li><strong>Generic Greetings</strong>: "Dear customer" instead of your actual name.</li>
            </ul>
        </div>`;
    }

    if (q.includes("spam") && (q.includes("what is") || q.includes("spam email"))) {
        return `**Spam** refers to unsolicited bulk email messages, usually sent for marketing, advertising, or malicious distribution.
        <div class="edu-card">
            <strong class="text-indigo-400"><i class="fa-solid fa-envelope-open-text mr-1"></i> Spam Traits:</strong>
            <p class="text-xs mt-1 text-slate-300">Spam emails often contain sensational headlines ("You Won!", "Guaranteed Returns"), lack clear sender names, and contain unsubscribing links that redirect to suspicious portals.</p>
        </div>`;
    }

    if (q.includes("social engineering") || q.includes("psychology")) {
        return `**Social Engineering** is the psychological manipulation of people into performing actions or divulging confidential information.
        <div class="edu-card">
            <strong class="text-amber-400"><i class="fa-solid fa-user-secret mr-1"></i> Key Tactics:</strong>
            <p class="text-xs mt-1 text-slate-300">Scammers leverage <strong>Urgency</strong> (fear of losing account), <strong>Authority</strong> (impersonating a CEO or officer), or <strong>Greed</strong> (claiming lottery prizes) to bypass logical filters.</p>
        </div>`;
    }

    if (q.includes("attachment") || q.includes("malicious attachment")) {
        return `**Malicious Attachments** are files sent by scammers that contain malware, spyware, or ransomware.
        <div class="edu-card">
            <strong class="text-rose-400"><i class="fa-solid fa-file-shield mr-1"></i> Dangerous Extensions:</strong>
            <p class="text-xs mt-1 text-slate-300">Avoid opening files ending in <strong>.exe, .scr, .zip, .rar</strong>, or MS Office files with macro extensions (<strong>.docm, .xlsm</strong>) unless you completely verify the sender.</p>
        </div>`;
    }

    if (q.includes("security tips") || q.includes("tips") || q.includes("safe browsing")) {
        return `Here are core **Cybersecurity Guidelines** to defend your inbox:
        <div class="edu-card">
            <strong class="text-emerald-400"><i class="fa-solid fa-circle-check mr-1"></i> Safe Habits:</strong>
            <ol class="text-xs space-y-1 mt-1 text-slate-300 ps-3 list-decimal">
                <li>Never share passwords or OTP codes via email.</li>
                <li>Verify the sender's actual domain address, not just their display name.</li>
                <li>Audit suspicious links using SpamShield AI before clicking.</li>
            </ol>
        </div>`;
    }

    if (q.includes("analyze another") || q.includes("how to scan")) {
        return "To analyze another email: clear the text editor by clicking 'Reset', paste your email text, and click 'Scan Email'!";
    }

    return "I am trained to explain prediction results, phishing markers, safe attachments, and social engineering. Ask me things like: \n• *Why is this email spam?*\n• *Is this email safe to open?*\n• *What is phishing?*";
}

// 5. WEB SPEECH API RECOGNITION (VOICE INPUT)
function toggleSpeechInput() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        showToast("Speech Recognition", "Web Speech API is not supported in this browser. Try Chrome or Edge.", "danger");
        return;
    }

    if (!speechRecognitionObj) {
        speechRecognitionObj = new SpeechRecognition();
        speechRecognitionObj.continuous = false;
        speechRecognitionObj.interimResults = false;
        speechRecognitionObj.lang = "en-US";
        
        speechRecognitionObj.onstart = () => {
            isSpeechRecording = true;
            chatMicIcon.className = "fa-solid fa-microphone text-rose-500 animate-pulse";
            document.getElementById("chat-mic-btn").classList.add("mic-active");
            showToast("Mic Active", "Listening to voice input...", "info");
        };
        
        speechRecognitionObj.onresult = (e) => {
            const result = e.results[0][0].transcript;
            chatbotInputBox.value = result;
            showToast("Speech Captured", `"${result}"`, "success");
            setTimeout(() => {
                submitChatQuery();
            }, 600);
        };
        
        speechRecognitionObj.onerror = (e) => {
            console.error("Speech Error:", e);
            showToast("Speech Error", "Could not capture speech details.", "danger");
            stopSpeechRecording();
        };
        
        speechRecognitionObj.onend = () => {
            stopSpeechRecording();
        };
    }

    if (isSpeechRecording) {
        speechRecognitionObj.stop();
    } else {
        speechRecognitionObj.start();
    }
}

function stopSpeechRecording() {
    isSpeechRecording = false;
    chatMicIcon.className = "fa-solid fa-microphone";
    const btn = document.getElementById("chat-mic-btn");
    if (btn) btn.classList.remove("mic-active");
}
