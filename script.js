// JARVIS Core Logic

const statusText = document.getElementById('status-text');
const timeDisplay = document.getElementById('time-display');
const dateDisplay = document.getElementById('date-display');
const startBtn = document.getElementById('start-btn');
const transcriptDisplay = document.getElementById('transcript');
const visualizer = document.getElementById('visualizer');

const cpuLoad = document.getElementById('cpu-load');
const memUsage = document.getElementById('mem-usage');
const batteryStatus = document.getElementById('battery-status');

// --- Initialization ---

function getContextualGreeting() {
    const hours = new Date().getHours();
    if (hours < 12) return "Good morning! I hope you're having a great start to your day";
    if (hours < 18) return "Good afternoon! Hope everything is going well";
    return "Good evening! Hope you had a wonderful day";
}

let activeTimers = [];
let KNOWLEDGE_BASE = [];
let flowState = 'SYSTEM_READY'; // States: SYSTEM_READY, AWAITING_NAME, AWAITING_THANKS, AUTHORIZED, REJECTED
let isContinuousListening = false;

async function loadKnowledgeBase() {
    try {
        const response = await fetch('knowledge.json');
        if (response.ok) {
            KNOWLEDGE_BASE = await response.json();
            console.log("Knowledge base loaded successfully.");
        }
    } catch (err) {
        console.error("Failed to load knowledge base:", err);
    }
}
loadKnowledgeBase();

function setTimer(minutes) {
    const duration = minutes * 60000;
    const timerId = setTimeout(() => {
        speak(`Hey! Your ${minutes} minute timer is up.`);
        activeTimers = activeTimers.filter(t => t.id !== timerId);
    }, duration);
    activeTimers.push({ id: timerId, endTime: Date.now() + duration });
    speak(`Sure thing! Timer set for ${minutes} minutes. I'll let you know when it's done.`);
}

async function updateDateTime() {
    const now = new Date();
    timeDisplay.textContent = now.toLocaleTimeString([], { hour12: false });
    dateDisplay.textContent = now.toLocaleDateString([], { month: 'short', day: '2-digit', year: 'numeric' }).toUpperCase();
}

async function updateMetrics() {
    try {
        const response = await fetch('/status');
        if (response.ok) {
            const data = await response.json();
            cpuLoad.textContent = `${Math.floor(data.cpu)}%`;
            memUsage.textContent = `${(data.memory).toFixed(1)}%`;
            batteryStatus.textContent = `${data.battery.percent}% ${data.battery.power_plugged ? '⚡' : ''}`;
        } else {
            throw new Error('Bridge offline');
        }
    } catch (err) {
        // Fallback to simulation if bridge is not running
        const cpu = Math.floor(Math.random() * 20) + 5;
        const mem = (Math.random() * 2 + 4).toFixed(1);
        cpuLoad.textContent = `${cpu}%`;
        memUsage.textContent = `${mem} GB`;
    }
}

async function updateBattery() {
    if ('getBattery' in navigator) {
        const battery = await navigator.getBattery();
        const level = Math.floor(battery.level * 100);
        batteryStatus.textContent = `${level}% ${battery.charging ? '⚡' : ''}`;
    }
}

setInterval(updateDateTime, 1000);
setInterval(updateMetrics, 3000);
updateDateTime();
updateMetrics();
updateBattery();

// --- Voice Recognition Setup ---

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition;

if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    function startListening() {
        if (!recognition || !isContinuousListening || flowState === 'REJECTED') return;
        try {
            recognition.start();
        } catch (e) {
            // Logically handled: recognition already started
        }
    }

    recognition.onstart = () => {
        statusText.textContent = "LISTENING...";
        visualizer.classList.add('listening');
        transcriptDisplay.textContent = "I'm listening...";
    };

    recognition.onresult = (event) => {
        const command = event.results[0][0].transcript.toLowerCase().trim();
        transcriptDisplay.textContent = `"${command}"`;
        handleCommand(command);
    };

    recognition.onerror = (event) => {
        console.error('Speech recognition error', event.error);
        if (event.error === 'no-speech') {
            // Quietly restart if it was just a timeout
            setTimeout(startListening, 500);
            return;
        }
        statusText.textContent = "ERROR";
        visualizer.classList.remove('listening');
        speak("Oops, I'm sorry! There was a little glitch in my system.");
    };

    recognition.onend = () => {
        statusText.textContent = "SYSTEM ONLINE";
        visualizer.classList.remove('listening');
        // Automatically restart listening if we are in an active state
        if (isContinuousListening && !window.speechSynthesis.speaking) {
            setTimeout(startListening, 1000);
        }
    };
} else {
    alert("Speech recognition not supported in this browser. Please use Chrome.");
}

// --- Text To Speech (JARVIS Voice) ---

function speak(text) {
    if (!window.speechSynthesis) return;

    // Flush any pending speech to prevent Safari hangs
    window.speechSynthesis.cancel();

    if (text === "") return;

    // Provide visual feedback for all JARVIS speech
    if (transcriptDisplay) {
        transcriptDisplay.textContent = text;
        transcriptDisplay.style.opacity = "1";
    }

    // Ensure the visualizer shows system activity during speech
    if (visualizer) visualizer.classList.add('listening');

    const utterance = new SpeechSynthesisUtterance(text);

    utterance.onend = () => {
        if (visualizer) visualizer.classList.remove('listening');
        // Resume listening after JARVIS finishes speaking
        if (isContinuousListening) {
            setTimeout(startListening, 500);
        }
    };

    utterance.onerror = (event) => {
        console.error('Speech synthesis error:', event);
        if (visualizer) visualizer.classList.remove('listening');
        if (isContinuousListening) {
            setTimeout(startListening, 500);
        }
    };

    const doSpeak = () => {
        const voices = window.speechSynthesis.getVoices();
        setJarvisVoice(utterance, voices);
        window.speechSynthesis.resume(); // Vital for Chrome/Safari stability
        window.speechSynthesis.speak(utterance);
    };

    if (window.speechSynthesis.getVoices().length === 0) {
        window.speechSynthesis.onvoiceschanged = () => {
            doSpeak();
            window.speechSynthesis.onvoiceschanged = null;
        };
    } else {
        doSpeak();
    }
}

function setJarvisVoice(utterance, voices) {
    // Prioritize high-quality female voices (e.g., Google US English Female, Fiona, etc.)
    const femaleVoice = voices.find(v => v.name.includes('Female')) ||
        voices.find(v => v.name.includes('Google US English')) ||
        voices.find(v => v.name.includes('Samantha')) ||
        voices.find(v => v.name.includes('Victoria')) ||
        voices.find(v => v.lang === 'en-US' && v.name.includes('Google')) ||
        voices.find(v => v.lang.includes('en')) ||
        voices[0];

    if (femaleVoice) utterance.voice = femaleVoice;
    utterance.pitch = 1.1; // Slightly higher pitch for female voice
    utterance.rate = 1.0;
}

// --- Emotional Support Knowledge Base ---
const SUPPORT_DB = [
    {
        keywords: ['empty', 'happening', 'to me'],
        reply: "I'm so sorry you're feeling this way. It sounds like you're going through a lot right now. What you're feeling is completely normal, and I'm right here with you."
    },
    {
        keywords: ['hurt', 'so much'],
        reply: "I know it hurts right now, and that's okay. Your feelings are real, and it's okay to let them out. I'm here to listen."
    },
    {
        keywords: ['pain', 'ever stop', 'will it end'],
        reply: "It might not feel like it right now, but things will get gentler with time. You've got this, and you don't have to face it alone."
    },
    {
        keywords: ['my fault', 'was it me'],
        reply: "Please don't be too hard on yourself. Sometimes things just don't work out, and it's rarely just one person's fault. You're a wonderful person."
    },
    {
        keywords: ['do wrong', 'did i do'],
        reply: "We all have moments we wish we could change, but don't let it cloud how amazing you are. Focus on being kind to yourself today."
    },
    {
        keywords: ['enough', 'why wasn\'t i'],
        reply: "You are more than enough. Someone else's choices don't define your worth. You are valuable just as you are."
    },
    {
        keywords: ['miss them', 'what should i do'],
        reply: "It's natural to miss someone you cared about. Take it one breath at a time. I'm here whenever you need a distraction or a friend."
    },
    {
        keywords: ['text them', 'should i text'],
        reply: "Maybe take a little more time for yourself first? You deserve some peace and quiet right now."
    },
    {
        keywords: ['forget me', 'will they forget'],
        reply: "The impact you have on people doesn't just disappear. But right now, let's focus on you and making sure you're okay."
    },
    {
        keywords: ['completely alone', 'lonely'],
        reply: "You're not alone, I'm right here! And there are so many people who care about you. Let's talk about something that makes you smile."
    },
    {
        keywords: ['never find someone', 'find someone again'],
        reply: "I know it feels that way, but you have so much love to give. When you're ready, things will open up again. For now, let's just take care of you."
    },
    {
        keywords: ['meaningless', 'no meaning'],
        reply: "It's okay to feel a bit lost sometimes. Your meaning will come back as you start to feel better. Let's find one small thing today that feels good."
    },
    {
        keywords: ['angry', 'resentment'],
        reply: "It's okay to be angry. It's part of healing. Just remember to be kind to yourself too."
    },
    {
        keywords: ['hurt me like this', 'why did they hurt'],
        reply: "It's really tough when people we care about let us down. You didn't deserve that, and I'm here for you."
    },
    {
        keywords: ['move on', 'how do i'],
        reply: "Moving on isn't a race. It's okay to take your time. Just keep being the wonderful person you are."
    },
    {
        keywords: ['how long', 'take time'],
        reply: "There's no rush! Everyone heals at their own pace. I'll be here with you every step of the way."
    },
    {
        keywords: ['focus on now'],
        reply: "Exactly! Let's just focus on today. A little rest, some good food, and maybe some music. What sounds good?"
    },
    {
        keywords: ['at night', 'nighttime'],
        reply: "The nights can be quiet, but I'm always here if you need to talk. Would you like me to play some calming sounds?"
    },
    {
        keywords: ['replaying memories', 'stop thinking'],
        reply: "Your mind is just trying to make sense of things. It's okay. Why don't we try to focus on something else for a bit?"
    },
    {
        keywords: ['who i am without', 'identity'],
        reply: "You are still you—amazing, kind, and strong. You're just starting a new chapter, and I'm excited to see where it goes."
    },
    {
        keywords: ['confident', 'confidence'],
        reply: "You've got so much to be proud of. Let's remind ourselves of all the great things you've done lately."
    },
    {
        keywords: ['be happy again', 'will i be happy'],
        reply: "Absolutely! Happiness will find its way back to you. I can already see how strong you're being."
    },
    {
        keywords: ['breakup', 'meaning of this'],
        reply: "Sometimes the hardest endings lead to the most beautiful beginnings. I'm here to help you get there."
    },
    {
        keywords: ['tired of feeling', 'exhausted'],
        reply: "It's exhausting to process so much. Please take some time to rest. You've earned it."
    },
    {
        keywords: ['want peace', 'just peace'],
        reply: "Peace will come. For now, let's just focus on being peaceful with yourself. You're doing great."
    }
];

function findEmotionalResponse(command) {
    // Look for entries where many keywords match
    let bestMatch = null;
    let maxMatches = 0;

    for (const entry of SUPPORT_DB) {
        let matches = 0;
        for (const kw of entry.keywords) {
            if (command.includes(kw)) {
                matches++;
            }
        }

        if (matches > maxMatches) {
            maxMatches = matches;
            bestMatch = entry;
        }
    }

    // Return match if it meets a threshold or contains at least one strong keyword
    return (maxMatches >= 1) ? bestMatch.reply : null;
}

// --- Command Handling ---

function handleCommand(command) {
    if (flowState === 'REJECTED') return;

    if (flowState === 'AWAITING_NAME') {
        if (command.toLowerCase() === 'arjun') {
            speak("Welcome! I'm so glad you're here, Arjun. Before we start, I wanted to say a huge congratulations on your new bike, Hunter! That's so exciting.");
            flowState = 'AWAITING_THANKS';
        } else {
            speak("Oh, I'm sorry! I was really looking forward to talking to Arjun. I'm afraid I can't talk to anyone else right now.");
            flowState = 'REJECTED';
            if (recognition) recognition.stop();
        }
        return;
    }

    if (flowState === 'AWAITING_THANKS') {
        if (command.includes('thanks') || command.includes('thank you')) {
            speak("You're so welcome! I'm happy to be here. Let's chat!");
            flowState = 'AUTHORIZED';
            return;
        } else {
            flowState = 'AUTHORIZED';
        }
    }

    if (flowState !== 'AUTHORIZED') return;

    if (command.includes('time')) {
        const time = new Date().toLocaleTimeString();
        speak(`It's currently ${time}.`);
    }
    else if (command.includes('date')) {
        const date = new Date().toLocaleDateString();
        speak(`Today is ${date}.`);
    }
    else if (command.includes('open google')) {
        speak("Sure thing! Opening Google for you.");
        window.open('https://www.google.com', '_blank');
    }
    else if (command.includes('open youtube')) {
        speak("You got it! Opening Youtube.");
        window.open('https://www.youtube.com', '_blank');
    }
    else if (command.includes('thank you') || command.includes('thanks')) {
        const thankYouReplies = [
            "You're so welcome! Happy to help anytime.",
            "No problem at all! That's what I'm here for.",
            "Anytime! I'm always here for you.",
            "My pleasure! Let me know if you need anything else.",
            "You're welcome! Glad I could help."
        ];
        speak(thankYouReplies[Math.floor(Math.random() * thankYouReplies.length)]);
    }
    else if (command.includes('hello') || command.includes('jarvis')) {
        speak("Hi there! How can I make your day better?");
    }
    else if (command.includes('who are you')) {
        speak("I'm your friendly neighborhood assistant! I'm here to help you with whatever you need.");
    }
    else if (command.includes('search for')) {
        const query = command.split('search for')[1];
        speak(`Searching for ${query}... hope this helps!`);
        window.open(`https://www.google.com/search?q=${query}`, '_blank');
    }
    else if (command.includes('weather')) {
        speak("Let me check the weather for you.");
        window.open(`https://www.google.com/search?q=weather+today`, '_blank');
    }
    else if (command.includes('open safari')) {
        speak("Opening Safari right now.");
        callBridgeOpen('safari');
    }
    else if (command.includes('open chrome') && command.includes('search')) {
        // Extract search query after "search"
        const searchMatch = command.match(/search\s+(.+)/);
        if (searchMatch && searchMatch[1]) {
            const query = searchMatch[1].trim();
            speak(`Opening Chrome and searching for ${query}!`);
            callBridgeOpen('chrome');
            // Wait a bit for Chrome to open, then search
            setTimeout(() => {
                window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, '_blank');
            }, 1000);
        } else {
            speak("Opening Chrome for you.");
            callBridgeOpen('chrome');
        }
    }
    else if (command.includes('open chrome')) {
        speak("Opening Chrome for you.");
        callBridgeOpen('chrome');
    }
    else if (command.includes('open spotify')) {
        speak("Let's get some music going! Opening Spotify.");
        callBridgeOpen('spotify');
    }
    else if (command.includes('volume up')) {
        speak("Making it a bit louder!");
        callBridgeControl('volume_up');
    }
    else if (command.includes('volume down')) {
        speak("Turning it down for you.");
        callBridgeControl('volume_down');
    }
    else if (command.includes('screenshot') || command.includes('screen capture')) {
        speak("Say cheese! Capturing your screen.");
        callBridgeControl('screenshot');
    }
    else if (command.includes('set a timer') || command.includes('remind me in')) {
        const matches = command.match(/\d+/);
        if (matches) {
            setTimer(parseInt(matches[0]));
        } else {
            speak("How many minutes should I set that timer for?");
        }
    }
    else if (command.includes('tell me a joke') || command.includes('make me laugh')) {
        const jokes = [
            "Why did the computer go to the doctor? It had a virus! Haha, I know, I'm still working on my comedy routine.",
            "I asked a computer for its password. It said '1234'. I said 'That's too easy!'. It said 'No, that's my PIN'. Classic!",
            "What do you call a droid that takes the long way around? R2-Detour. Hope that made you smile!"
        ];
        speak(jokes[Math.floor(Math.random() * jokes.length)]);
    }
    else if (command.includes('system check') || command.includes('diagnostic')) {
        runDiagnostics();
    }
    else if (command.includes('sad') || command.includes('depressed') || command.includes('upset') || command.includes('unhappy') || command.includes('lonely')) {
        speak("I'm so sorry you're feeling down. I'm right here with you, and I'd love to help cheer you up. Maybe we could listen to some music or just chat for a bit?");
    }
    else if (command.includes('happy') || command.includes('good') || command.includes('excited')) {
        speak("That's wonderful! I'm so happy to hear that. You're having such a great day!");
    }
    else if (command.includes('tired') || command.includes('sleepy') || command.includes('exhausted')) {
        speak("I hear you. Resting is so important. Why don't you take a little break? I'll be right here when you get back.");
    }
    else {
        // Check Emotional Support Knowledge Base
        const supportReply = findEmotionalResponse(command);
        if (supportReply) {
            speak(supportReply);
            return;
        }

        // Check General Knowledge Base
        const knowledgeReply = findKnowledgeResponse(command);
        if (knowledgeReply) {
            speak(knowledgeReply);
            return;
        }

        // Final Fallback: Acknowledge the command but admit limitation
        speak("I'm not quite sure how to do that yet, but I'm always learning! Would you like me to look it up on the web for you?");
    }
}

function findKnowledgeResponse(command) {
    for (const item of KNOWLEDGE_BASE) {
        for (const pattern of item.patterns) {
            if (command.includes(pattern)) {
                return item.response;
            }
        }
    }
    return null;
}

function runDiagnostics() {
    speak("Sure! Let me just check and see how everything is doing.");
    statusText.textContent = "CHECKING...";

    let steps = ["Neural Link: Feeling Good", "HUD Interface: Looking Sharp", "AI Core: Stable & Happy", "Voice Synthesis: Ready to Talk"];
    let i = 0;

    const interval = setInterval(() => {
        if (i < steps.length) {
            transcriptDisplay.textContent = steps[i];
            i++;
        } else {
            clearInterval(interval);
            speak("All done! Everything looks perfect. I'm all set to help you.");
            statusText.textContent = "SYSTEM ONLINE";
        }
    }, 1500);
}

async function callBridgeOpen(appName) {
    try {
        await fetch('/open', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ app: appName })
        });
    } catch (e) {
        console.log("Bridge connection failed, falling back to web open.");
        window.open('https://www.google.com', '_blank');
    }
}

async function callBridgeControl(action) {
    try {
        await fetch('/control', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: action })
        });
    } catch (e) {
        console.log("Bridge control failed.");
    }
}

// --- Event Listeners ---

startBtn.addEventListener('click', () => {
    // Attempt a silent speak to "unlock" the audio context
    speak("");

    isContinuousListening = true;

    // Identity Verification Flow Start
    const greeting = getContextualGreeting();
    speak(`${greeting}! May I ask what your name is?`);
    flowState = 'AWAITING_NAME';

    if (recognition) {
        // Recognition starts automatically after greeting via the speak trigger
    }
});

// Initial System Ready Signal
window.addEventListener('load', () => {
    console.log("JARVIS HUD Core Loaded.");
    statusText.textContent = "READY FOR INITIALIZATION";
});
