class VoiceCommandApp {
    constructor() {
        this.recognition = null;
        this.synthesis = null;
        this.isListening = false;
        this.isSpeaking = false;
        this.voiceEnabled = true;
        this.lastSpokenText = '';
        this.micButton = document.getElementById('micButton');
        this.status = document.getElementById('status');
        this.transcript = document.getElementById('transcript');
        this.commandLog = document.getElementById('commandLog');
        
        this.initializeSpeechRecognition();
        this.initializeSpeechSynthesis();
        this.setupEventListeners();
        this.logCommand('System initialized', 'Voice Command App is ready to use', 'success');
    }
    
    initializeSpeechRecognition() {
        // Check for browser support
        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            this.showError('Speech recognition not supported in this browser. Please use Chrome, Edge, or Safari.');
            return;
        }
        
        // Initialize speech recognition
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        this.recognition = new SpeechRecognition();
        
        // Configure recognition settings
        this.recognition.continuous = false;
        this.recognition.interimResults = true;
        this.recognition.lang = 'en-US';
        this.recognition.maxAlternatives = 1;
        
        // Set up event handlers
        this.recognition.onstart = () => this.onRecognitionStart();
        this.recognition.onresult = (event) => this.onRecognitionResult(event);
        this.recognition.onerror = (event) => this.onRecognitionError(event);
        this.recognition.onend = () => this.onRecognitionEnd();
    }
    
    initializeSpeechSynthesis() {
        if (!('speechSynthesis' in window)) {
            this.showError('Speech synthesis not supported in this browser');
            this.voiceEnabled = false;
            return;
        }
        
        this.synthesis = window.speechSynthesis;
        
        // Wait for voices to be loaded
        if (this.synthesis.getVoices().length === 0) {
            this.synthesis.addEventListener('voiceschanged', () => {
                this.loadVoices();
            });
        } else {
            this.loadVoices();
        }
    }
    
    loadVoices() {
        this.voices = this.synthesis.getVoices();
        // Prefer English voices
        this.selectedVoice = this.voices.find(voice => 
            voice.lang.startsWith('en') && voice.localService
        ) || this.voices.find(voice => 
            voice.lang.startsWith('en')
        ) || this.voices[0];
    }
    
    setupEventListeners() {
        this.micButton.addEventListener('click', () => this.toggleListening());
        
        // Add voice button event listener
        const voiceButton = document.getElementById('voiceButton');
        if (voiceButton) {
            voiceButton.addEventListener('click', () => this.toggleVoice());
            this.updateVoiceButtonState();
        }
        
        // Keyboard shortcut (Space bar to toggle)
        document.addEventListener('keydown', (event) => {
            if (event.code === 'Space' && event.target === document.body) {
                event.preventDefault();
                this.toggleListening();
            }
        });
    }
    
    toggleListening() {
        if (!this.recognition) {
            this.showError('Speech recognition not available');
            return;
        }
        
        if (this.isListening) {
            this.stopListening();
        } else {
            this.startListening();
        }
    }
    
    startListening() {
        try {
            this.recognition.start();
        } catch (error) {
            this.showError('Failed to start speech recognition: ' + error.message);
        }
    }
    
    stopListening() {
        if (this.recognition) {
            this.recognition.stop();
        }
    }
    
    onRecognitionStart() {
        this.isListening = true;
        this.updateUI('listening', 'Listening...');
        this.transcript.textContent = 'Listening...';
        this.transcript.classList.add('active');
    }
    
    onRecognitionResult(event) {
        let interimTranscript = '';
        let finalTranscript = '';
        
        for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            const confidence = event.results[i][0].confidence;
            
            if (event.results[i].isFinal) {
                finalTranscript += transcript;
            } else {
                interimTranscript += transcript;
            }
        }
        
        if (finalTranscript) {
            this.transcript.textContent = finalTranscript;
            this.processCommand(finalTranscript.trim());
        } else {
            this.transcript.textContent = interimTranscript;
        }
    }
    
    onRecognitionError(event) {
        let errorMessage = 'Speech recognition error';
        
        switch (event.error) {
            case 'no-speech':
                errorMessage = 'No speech detected. Please try again.';
                break;
            case 'audio-capture':
                errorMessage = 'Microphone not accessible. Please check permissions.';
                break;
            case 'not-allowed':
                errorMessage = 'Microphone permission denied. Please allow microphone access.';
                break;
            case 'network':
                errorMessage = 'Network error occurred during speech recognition.';
                break;
            default:
                errorMessage = `Speech recognition error: ${event.error}`;
        }
        
        this.showError(errorMessage);
        this.logCommand('Error', errorMessage, 'error');
    }
    
    onRecognitionEnd() {
        this.isListening = false;
        this.updateUI('ready', 'Ready to listen');
        this.transcript.classList.remove('active');
    }
    
    processCommand(command) {
        this.updateUI('processing', 'Processing command...');
        
        const lowerCommand = command.toLowerCase();
        let executed = false;
        let result = '';
        
        try {
            // Navigation commands
            if (lowerCommand.includes('go to') || lowerCommand.includes('open') || lowerCommand.includes('navigate to')) {
                executed = this.handleNavigationCommand(lowerCommand);
                result = executed ? 'Navigation command executed' : 'Could not execute navigation command';
            }
            // Comments section navigation
            else if (lowerCommand.includes('comments') || lowerCommand.includes('comment section')) {
                executed = this.navigateToComments();
                result = executed ? 'Navigated to comments section' : 'Could not find comments section';
            }
            // Page section navigation
            else if (lowerCommand.includes('go to section') || lowerCommand.includes('navigate to section')) {
                executed = this.navigateToSection(lowerCommand);
                result = executed ? 'Navigated to section' : 'Could not find section';
            }
            // Search commands
            else if (lowerCommand.includes('search for') || lowerCommand.includes('google') || lowerCommand.includes('find')) {
                executed = this.handleSearchCommand(lowerCommand);
                result = executed ? 'Search command executed' : 'Could not execute search command';
            }
            // Tab management
            else if (lowerCommand.includes('new tab') || lowerCommand.includes('open tab')) {
                executed = this.openNewTab();
                result = executed ? 'New tab opened' : 'Could not open new tab';
            }
            else if (lowerCommand.includes('close tab')) {
                executed = this.closeTab();
                result = executed ? 'Tab closed' : 'Could not close tab';
            }
            else if (lowerCommand.includes('next tab') || lowerCommand.includes('switch tab')) {
                executed = this.switchToNextTab();
                result = executed ? 'Switched to next tab' : 'Use Ctrl+Tab to switch tabs';
            }
            else if (lowerCommand.includes('previous tab') || lowerCommand.includes('last tab')) {
                executed = this.switchToPreviousTab();
                result = executed ? 'Switched to previous tab' : 'Use Ctrl+Shift+Tab to switch tabs';
            }
            // Browser navigation
            else if (lowerCommand.includes('go back') || lowerCommand.includes('back') || lowerCommand.includes('previous')) {
                executed = this.goBack();
                result = executed ? 'Navigated back' : 'Could not go back';
            }
            else if (lowerCommand.includes('go forward') || lowerCommand.includes('forward') || lowerCommand.includes('next')) {
                executed = this.goForward();
                result = executed ? 'Navigated forward' : 'Could not go forward';
            }
            else if (lowerCommand.includes('refresh') || lowerCommand.includes('reload')) {
                executed = this.refreshPage();
                result = executed ? 'Page refreshed' : 'Could not refresh page';
            }
            // Scrolling commands
            else if (lowerCommand.includes('scroll up') || lowerCommand.includes('page up')) {
                executed = this.scrollUp();
                result = 'Scrolled up';
            }
            else if (lowerCommand.includes('scroll down') || lowerCommand.includes('page down')) {
                executed = this.scrollDown();
                result = 'Scrolled down';
            }
            else if (lowerCommand.includes('scroll to top') || lowerCommand.includes('top of page') || lowerCommand.includes('beginning')) {
                executed = this.scrollToTop();
                result = 'Scrolled to top';
            }
            else if (lowerCommand.includes('scroll to bottom') || lowerCommand.includes('bottom of page') || lowerCommand.includes('end')) {
                executed = this.scrollToBottom();
                result = 'Scrolled to bottom';
            }
            // Zoom commands
            else if (lowerCommand.includes('zoom in') || lowerCommand.includes('make bigger')) {
                executed = this.zoomIn();
                result = executed ? 'Zoomed in' : 'Could not zoom in';
            }
            else if (lowerCommand.includes('zoom out') || lowerCommand.includes('make smaller')) {
                executed = this.zoomOut();
                result = executed ? 'Zoomed out' : 'Could not zoom out';
            }
            // Click commands
            else if (lowerCommand.includes('click') || lowerCommand.includes('press')) {
                executed = this.handleClickCommand(lowerCommand);
                result = executed ? 'Click command executed' : 'Could not execute click command';
            }
            // Voice control commands
            else if (lowerCommand.includes('toggle voice') || lowerCommand.includes('voice on') || lowerCommand.includes('voice off')) {
                executed = this.toggleVoice();
                result = executed ? 'Voice feedback enabled' : 'Voice feedback disabled';
            }
            else if (lowerCommand.includes('stop speaking') || lowerCommand.includes('stop talking') || lowerCommand.includes('quiet')) {
                this.stopSpeaking();
                executed = true;
                result = 'Speech stopped';
            }
            else if (lowerCommand.includes('repeat') || lowerCommand.includes('say again')) {
                executed = this.repeatLastCommand();
                result = executed ? 'Repeating last command' : 'No previous command to repeat';
            }
            else {
                result = 'Command not recognized. Please try again.';
            }
            
            this.logCommand(command, result, executed ? 'success' : 'error');
            
        } catch (error) {
            result = 'Error executing command: ' + error.message;
            this.logCommand(command, result, 'error');
        }
        
        // Provide immediate voice feedback for command recognition
        if (executed) {
            this.speak('Command executed successfully');
        } else {
            this.speak('Command failed or not recognized');
        }
        
        setTimeout(() => {
            this.updateUI('ready', 'Ready to listen');
        }, 1000);
    }
    
    handleNavigationCommand(command) {
        try {
            let url = '';
            
            if (command.includes('go to') || command.includes('open')) {
                const match = command.match(/(?:go to|open)\s+(.+)/);
                if (match) {
                    let site = match[1].trim();
                    
                    // Handle common sites
                    const siteMap = {
                        'google': 'https://www.google.com',
                        'youtube': 'https://www.youtube.com',
                        'facebook': 'https://www.facebook.com',
                        'twitter': 'https://www.twitter.com',
                        'instagram': 'https://www.instagram.com',
                        'linkedin': 'https://www.linkedin.com',
                        'github': 'https://www.github.com',
                        'stackoverflow': 'https://stackoverflow.com',
                        'reddit': 'https://www.reddit.com',
                        'amazon': 'https://www.amazon.com'
                    };
                    
                    if (siteMap[site]) {
                        url = siteMap[site];
                    } else if (site.includes('.')) {
                        url = site.startsWith('http') ? site : 'https://' + site;
                    } else {
                        url = 'https://www.google.com/search?q=' + encodeURIComponent(site);
                    }
                    
                    window.open(url, '_blank');
                    return true;
                }
            }
            return false;
        } catch (error) {
            console.error('Navigation error:', error);
            return false;
        }
    }
    
    handleSearchCommand(command) {
        try {
            let query = '';
            
            if (command.includes('search for')) {
                const match = command.match(/search for\s+(.+)/);
                if (match) query = match[1].trim();
            } else if (command.includes('google')) {
                const match = command.match(/google\s+(.+)/);
                if (match) query = match[1].trim();
            }
            
            if (query) {
                const searchUrl = 'https://www.google.com/search?q=' + encodeURIComponent(query);
                window.open(searchUrl, '_blank');
                return true;
            }
            return false;
        } catch (error) {
            console.error('Search error:', error);
            return false;
        }
    }
    
    openNewTab() {
        try {
            // Try to open a new tab with a useful default page
            const newTab = window.open('https://www.google.com', '_blank');
            
            // Check if the popup was blocked
            if (!newTab || newTab.closed || typeof newTab.closed == 'undefined') {
                // Popup was blocked, show user instruction
                this.showError('Popup blocked! Please allow popups for this site or use Ctrl+T to open a new tab.');
                return false;
            }
            
            // Focus the new tab if possible
            if (newTab.focus) {
                newTab.focus();
            }
            
            return true;
        } catch (error) {
            console.error('New tab error:', error);
            this.showError('Cannot open new tab. Try using Ctrl+T manually.');
            return false;
        }
    }
    
    closeTab() {
        try {
            // Check if this is the only tab/window
            if (window.history.length <= 1) {
                this.showError('Cannot close the last tab. Use Alt+F4 to close the browser.');
                return false;
            }
            
            // Try to close the current tab
            window.close();
            
            // If window.close() doesn't work (common in modern browsers)
            // Provide user instruction
            setTimeout(() => {
                if (!window.closed) {
                    this.showError('Cannot close tab automatically. Use Ctrl+W to close this tab.');
                }
            }, 100);
            
            return true;
        } catch (error) {
            console.error('Close tab error:', error);
            this.showError('Cannot close tab automatically. Use Ctrl+W to close this tab.');
            return false;
        }
    }
    
    switchToNextTab() {
        try {
            // Simulate Ctrl+Tab keyboard shortcut
            const event = new KeyboardEvent('keydown', {
                key: 'Tab',
                code: 'Tab',
                ctrlKey: true,
                bubbles: true,
                cancelable: true
            });
            
            document.dispatchEvent(event);
            
            // Since we can't directly control browser tabs, show instruction
            this.showError('Use Ctrl+Tab to switch to the next tab.');
            return false;
        } catch (error) {
            console.error('Switch tab error:', error);
            this.showError('Use Ctrl+Tab to switch to the next tab.');
            return false;
        }
    }
    
    switchToPreviousTab() {
        try {
            // Simulate Ctrl+Shift+Tab keyboard shortcut
            const event = new KeyboardEvent('keydown', {
                key: 'Tab',
                code: 'Tab',
                ctrlKey: true,
                shiftKey: true,
                bubbles: true,
                cancelable: true
            });
            
            document.dispatchEvent(event);
            
            // Since we can't directly control browser tabs, show instruction
            this.showError('Use Ctrl+Shift+Tab to switch to the previous tab.');
            return false;
        } catch (error) {
            console.error('Switch tab error:', error);
            this.showError('Use Ctrl+Shift+Tab to switch to the previous tab.');
            return false;
        }
    }
    
    goBack() {
        try {
            window.history.back();
            return true;
        } catch (error) {
            console.error('Go back error:', error);
            return false;
        }
    }
    
    goForward() {
        try {
            window.history.forward();
            return true;
        } catch (error) {
            console.error('Go forward error:', error);
            return false;
        }
    }
    
    refreshPage() {
        try {
            window.location.reload();
            return true;
        } catch (error) {
            console.error('Refresh error:', error);
            return false;
        }
    }
    
    scrollUp() {
        window.scrollBy(0, -300);
        return true;
    }
    
    scrollDown() {
        window.scrollBy(0, 300);
        return true;
    }
    
    scrollToTop() {
        window.scrollTo(0, 0);
        return true;
    }
    
    scrollToBottom() {
        window.scrollTo(0, document.body.scrollHeight);
        return true;
    }
    
    zoomIn() {
        try {
            document.body.style.zoom = (parseFloat(document.body.style.zoom || 1) + 0.1).toString();
            return true;
        } catch (error) {
            console.error('Zoom in error:', error);
            return false;
        }
    }
    
    zoomOut() {
        try {
            const currentZoom = parseFloat(document.body.style.zoom || 1);
            if (currentZoom > 0.5) {
                document.body.style.zoom = (currentZoom - 0.1).toString();
            }
            return true;
        } catch (error) {
            console.error('Zoom out error:', error);
            return false;
        }
    }
    
    navigateToComments() {
        try {
            // Look for common comment section selectors
            const commentSelectors = [
                '#comments',
                '.comments',
                '#comment-section',
                '.comment-section',
                '[id*="comment"]',
                '[class*="comment"]',
                '#disqus_thread',
                '.disqus-comments',
                '#fb-comments',
                '.fb-comments'
            ];
            
            for (const selector of commentSelectors) {
                const element = document.querySelector(selector);
                if (element) {
                    element.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    return true;
                }
            }
            
            // If no specific comment section found, look for text content
            const allElements = document.querySelectorAll('*');
            for (const element of allElements) {
                const text = element.textContent.toLowerCase();
                if (text.includes('comments') && element.offsetHeight > 0) {
                    element.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    return true;
                }
            }
            
            return false;
        } catch (error) {
            console.error('Navigate to comments error:', error);
            return false;
        }
    }
    
    navigateToSection(command) {
        try {
            // Extract section name from command
            const match = command.match(/(?:go to section|navigate to section)\s+(.+)/);
            if (!match) return false;
            
            const sectionName = match[1].trim();
            
            // Look for section by ID or class
            const sectionSelectors = [
                `#${sectionName}`,
                `.${sectionName}`,
                `[id*="${sectionName}"]`,
                `[class*="${sectionName}"]`
            ];
            
            for (const selector of sectionSelectors) {
                const element = document.querySelector(selector);
                if (element) {
                    element.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    return true;
                }
            }
            
            // Look for headings containing the section name
            const headings = document.querySelectorAll('h1, h2, h3, h4, h5, h6');
            for (const heading of headings) {
                if (heading.textContent.toLowerCase().includes(sectionName.toLowerCase())) {
                    heading.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    return true;
                }
            }
            
            return false;
        } catch (error) {
            console.error('Navigate to section error:', error);
            return false;
        }
    }
    
    handleClickCommand(command) {
        try {
            // Extract what to click from command
            const clickMatch = command.match(/(?:click|press)\s+(.+)/);
            if (!clickMatch) return false;
            
            const target = clickMatch[1].trim().toLowerCase();
            
            // Common clickable elements
            const clickTargets = {
                'button': 'button',
                'submit': 'input[type="submit"], button[type="submit"]',
                'link': 'a',
                'menu': '.menu, #menu, [class*="menu"]',
                'search': 'input[type="search"], .search-button, #search-button',
                'login': '.login, #login, [class*="login"]',
                'signup': '.signup, #signup, [class*="signup"]',
                'home': '.home, #home, [href*="home"]',
                'back': '.back, #back, [class*="back"]'
            };
            
            // Try to find and click the target
            if (clickTargets[target]) {
                const element = document.querySelector(clickTargets[target]);
                if (element) {
                    element.click();
                    return true;
                }
            }
            
            // Look for elements containing the target text
            const allClickable = document.querySelectorAll('button, a, input[type="submit"], [onclick], [role="button"]');
            for (const element of allClickable) {
                if (element.textContent.toLowerCase().includes(target) || 
                    element.getAttribute('aria-label')?.toLowerCase().includes(target)) {
                    element.click();
                    return true;
                }
            }
            
            return false;
        } catch (error) {
            console.error('Click command error:', error);
            return false;
        }
    }
    
    updateUI(state, message) {
        this.status.textContent = message;
        this.status.className = 'status ' + state;
        this.micButton.className = 'mic-button ' + state;
    }
    
    showError(message) {
        this.updateUI('error', message);
        setTimeout(() => {
            this.updateUI('ready', 'Ready to listen');
        }, 3000);
    }
    
    speak(text, priority = 'normal') {
        if (!this.voiceEnabled || !this.synthesis || this.isSpeaking) {
            return;
        }
        
        // Cancel any ongoing speech for high priority messages
        if (priority === 'high' && this.synthesis.speaking) {
            this.synthesis.cancel();
        }
        
        const utterance = new SpeechSynthesisUtterance(text);
        
        if (this.selectedVoice) {
            utterance.voice = this.selectedVoice;
        }
        
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        utterance.volume = 0.8;
        
        utterance.onstart = () => {
            this.isSpeaking = true;
        };
        
        utterance.onend = () => {
            this.isSpeaking = false;
        };
        
        utterance.onerror = (event) => {
            console.error('Speech synthesis error:', event.error);
            this.isSpeaking = false;
        };
        
        this.synthesis.speak(utterance);
        this.lastSpokenText = text;
    }
    
    stopSpeaking() {
        if (this.synthesis && this.synthesis.speaking) {
            this.synthesis.cancel();
            this.isSpeaking = false;
        }
    }
    
    repeatLastCommand() {
        if (this.lastSpokenText) {
            this.speak(this.lastSpokenText);
            return true;
        }
        return false;
    }
    
    toggleVoice() {
        this.voiceEnabled = !this.voiceEnabled;
        const status = this.voiceEnabled ? 'enabled' : 'disabled';
        this.logCommand('Voice Toggle', `Voice feedback ${status}`, 'success');
        
        if (!this.voiceEnabled && this.isSpeaking) {
            this.stopSpeaking();
        }
        
        this.updateVoiceButtonState();
        return this.voiceEnabled;
    }
    
    updateVoiceButtonState() {
        const voiceButton = document.getElementById('voiceButton');
        if (voiceButton) {
            if (this.voiceEnabled) {
                voiceButton.classList.remove('disabled');
                voiceButton.setAttribute('aria-label', 'Disable voice feedback');
            } else {
                voiceButton.classList.add('disabled');
                voiceButton.setAttribute('aria-label', 'Enable voice feedback');
            }
        }
    }
    
    logCommand(command, result, type = 'info') {
        const logEntry = document.createElement('div');
        logEntry.className = `log-entry ${type}`;
        
        const timestamp = new Date().toLocaleTimeString();
        logEntry.innerHTML = `
            <div class="timestamp">${timestamp}</div>
            <div class="command">${command}</div>
            <div class="result">${result}</div>
        `;
        
        this.commandLog.insertBefore(logEntry, this.commandLog.firstChild);
        
        // Keep only the last 10 log entries
        while (this.commandLog.children.length > 10) {
            this.commandLog.removeChild(this.commandLog.lastChild);
        }
        
        // Provide voice feedback for important events
        if (type === 'success' && this.voiceEnabled) {
            this.speak(result);
        } else if (type === 'error' && this.voiceEnabled) {
            this.speak(`Error: ${result}`, 'high');
        }
    }
}

// Initialize the app when the page loads
let voiceApp;
document.addEventListener('DOMContentLoaded', () => {
    voiceApp = new VoiceCommandApp();
});

// Handle page visibility changes
document.addEventListener('visibilitychange', () => {
    if (document.hidden && voiceApp && voiceApp.isListening) {
        voiceApp.stopListening();
    }
});