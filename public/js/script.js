// public/js/script.js
class MindEaseApp {
    constructor() {
        this.selectedDuration = 5; // Default duration
        this.currentAudio = null;
        this.timerInterval = null;
        this.remainingTime = 0;
        this.isTimerRunning = false;
        this.selectedSound = null;
        this.meditationGuide = '';
        
        this.initializeEventListeners();
        this.updateCharCounter();
        this.checkFormValidity();
    }

    initializeEventListeners() {
        // Mood input character counter
        const moodInput = document.getElementById('mood-input');
        const charCount = document.getElementById('char-count');
        
        if (moodInput) {
            moodInput.addEventListener('input', () => {
                const length = moodInput.value.length;
                charCount.textContent = length;
                charCount.style.color = length > 40 ? '#ef4444' : '#797979';
                this.checkFormValidity();
            });
        }

        // Duration selection
        document.querySelectorAll('.timer').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.timer').forEach(b => b.classList.remove('selected'));
                btn.classList.add('selected');
                this.selectedDuration = parseInt(btn.dataset.time);
                this.checkFormValidity();
            });
        });

        // Create session button
        const createSessionBtn = document.getElementById('create-session-btn');
        if (createSessionBtn) {
            createSessionBtn.addEventListener('click', () => {
                this.createMeditationSession();
            });
        }

        // Audio controls
        const playPauseBtn = document.getElementById('play-pause-btn');
        if (playPauseBtn) {
            playPauseBtn.addEventListener('click', () => {
                this.toggleAudioPlayback();
            });
        }

        const volumeSlider = document.getElementById('volume-slider');
        if (volumeSlider) {
            volumeSlider.addEventListener('input', (e) => {
                if (this.currentAudio) {
                    this.currentAudio.volume = e.target.value / 100;
                }
            });
        }

        // Start meditation button
        const startMeditationBtn = document.getElementById('start-meditation-btn');
        if (startMeditationBtn) {
            startMeditationBtn.addEventListener('click', () => {
                this.startMeditationTimer();
            });
        }

        // New session button
        const newSessionBtn = document.getElementById('new-session-btn');
        if (newSessionBtn) {
            newSessionBtn.addEventListener('click', () => {
                this.resetToStart();
            });
        }

        // Modal controls
        const keepWorkingBtn = document.getElementById('keep-working');
        const quitAnywayBtn = document.getElementById('quit-anyway');
        
        if (keepWorkingBtn) {
            keepWorkingBtn.addEventListener('click', () => {
                this.hideModal();
            });
        }

        if (quitAnywayBtn) {
            quitAnywayBtn.addEventListener('click', () => {
                window.location.href = '/';
            });
        }
    }

    updateCharCounter() {
        const moodInput = document.getElementById('mood-input');
        const charCount = document.getElementById('char-count');
        if (moodInput && charCount) {
            charCount.textContent = moodInput.value.length;
        }
    }

    checkFormValidity() {
        const moodInput = document.getElementById('mood-input');
        const createBtn = document.getElementById('create-session-btn');
        
        if (moodInput && createBtn) {
            const mood = moodInput.value.trim();
            const isValid = mood.length > 0 && this.selectedDuration > 0;
            
            createBtn.disabled = !isValid;
        }
    }

    async createMeditationSession() {
        const moodInput = document.getElementById('mood-input');
        const mood = moodInput.value.trim();
        
        if (!mood || !this.selectedDuration) {
            alert('Please fill in your mood and select a duration.');
            return;
        }

        // Show loading section
        this.showSection('loading-section');

        try {
            // Generate meditation guide and get sounds simultaneously
            const [guideResponse, soundsResponse] = await Promise.all([
                this.generateMeditationGuide(mood, this.selectedDuration),
                this.getMeditationSounds(mood, this.selectedDuration)
            ]);

            if (guideResponse.success && soundsResponse.success) {
                this.meditationGuide = guideResponse.guide;
                this.displayMeditationSession(mood, this.selectedDuration, soundsResponse.sounds);
            } else {
                throw new Error('Failed to create meditation session');
            }
        } catch (error) {
            console.error('Error creating session:', error);
            alert('Sorry, we couldn\'t create your meditation session. Please try again.');
            this.showSection('setup-section');
        }
    }

    async generateMeditationGuide(mood, duration) {
        const response = await fetch('/api/generate-meditation', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ mood, duration })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        return await response.json();
    }

    async getMeditationSounds(mood, duration) {
        const response = await fetch('/api/get-sounds', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ mood, duration })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        return await response.json();
    }

    displayMeditationSession(mood, duration, sounds) {
        // Update session info
        document.getElementById('session-mood').textContent = mood;
        document.getElementById('session-duration').textContent = duration;
        document.getElementById('time-display').textContent = this.formatTime(duration * 60);
        
        // Display meditation guide
        document.getElementById('guide-content').textContent = this.meditationGuide;
        
        // Display sound options
        this.displaySoundOptions(sounds);
        
        // Show meditation section
        this.showSection('meditation-section');
    }

    displaySoundOptions(sounds) {
        const soundOptions = document.getElementById('sound-options');
        soundOptions.innerHTML = '';

        if (sounds.length === 0) {
            soundOptions.innerHTML = '<p>No suitable sounds found. You can meditate in silence.</p>';
            return;
        }

        sounds.forEach((sound, index) => {
            const soundOption = document.createElement('div');
            soundOption.className = 'sound-option';
            soundOption.dataset.soundId = sound.id;
            soundOption.dataset.soundUrl = sound.preview;
            
            soundOption.innerHTML = `
                <div class="sound-name">${this.truncateText(sound.name, 30)}</div>
                <div class="sound-info">
                    Duration: ${sound.duration}s | By: ${sound.username}
                </div>
            `;
            
            soundOption.addEventListener('click', () => {
                this.selectSound(soundOption, sound);
            });
            
            soundOptions.appendChild(soundOption);
            
            // Auto-select first sound
            if (index === 0) {
                this.selectSound(soundOption, sound);
            }
        });
    }

    selectSound(soundElement, sound) {
        // Remove previous selection
        document.querySelectorAll('.sound-option').forEach(opt => {
            opt.classList.remove('selected');
        });
        
        // Select current sound
        soundElement.classList.add('selected');
        this.selectedSound = sound;
        
        // Setup audio
        this.setupAudio(sound.preview);
        
        // Show audio player
        document.getElementById('audio-player').style.display = 'block';
    }

    setupAudio(audioUrl) {
        const audio = document.getElementById('meditation-audio');
        audio.src = audioUrl;
        audio.volume = 0.7;
        audio.loop = true;
        
        this.currentAudio = audio;
        
        // Reset play button
        const playIcon = document.getElementById('play-icon');
        playIcon.className = 'fas fa-play';
    }

    toggleAudioPlayback() {
        if (!this.currentAudio) return;
        
        const playIcon = document.getElementById('play-icon');
        
        if (this.currentAudio.paused) {
            this.currentAudio.play();
            playIcon.className = 'fas fa-pause';
        } else {
            this.currentAudio.pause();
            playIcon.className = 'fas fa-play';
        }
    }

    startMeditationTimer() {
        if (this.isTimerRunning) return;
        
        this.remainingTime = this.selectedDuration * 60;
        this.isTimerRunning = true;
        
        // Update button
        const startBtn = document.getElementById('start-meditation-btn');
        startBtn.innerHTML = '<i class="fas fa-pause"></i> Meditation in Progress';
        startBtn.disabled = true;
        
        // Start audio if available
        if (this.currentAudio && this.currentAudio.paused) {
            this.currentAudio.play();
            document.getElementById('play-icon').className = 'fas fa-pause';
        }
        
        // Start countdown
        this.timerInterval = setInterval(() => {
            this.remainingTime--;
            document.getElementById('time-display').textContent = this.formatTime(this.remainingTime);
            
            if (this.remainingTime <= 0) {
                this.completeMeditation();
            }
        }, 1000);
    }

    completeMeditation() {
        // Stop timer
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
            this.timerInterval = null;
        }
        
        this.isTimerRunning = false;
        
        // Stop audio
        if (this.currentAudio) {
            this.currentAudio.pause();
            this.currentAudio.currentTime = 0;
        }
        
        // Show completion section
        this.showSection('complete-section');
    }

    resetToStart() {
        // Stop any running timer
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
            this.timerInterval = null;
        }
        
        // Stop audio
        if (this.currentAudio) {
            this.currentAudio.pause();
            this.currentAudio.currentTime = 0;
        }
        
        // Reset form
        const moodInput = document.getElementById('mood-input');
        if (moodInput) {
            moodInput.value = '';
        }
        
        // Reset selections
        document.querySelectorAll('.timer').forEach(btn => {
            btn.classList.remove('selected');
        });
        document.querySelector('.timer[data-time="5"]').classList.add('selected');
        this.selectedDuration = 5;
        
        // Reset state
        this.isTimerRunning = false;
        this.selectedSound = null;
        this.currentAudio = null;
        
        // Show setup section
        this.showSection('setup-section');
        this.checkFormValidity();
        this.updateCharCounter();
    }

    showSection(sectionId) {
        // Hide all sections
        const sections = ['setup-section', 'loading-section', 'meditation-section', 'complete-section'];
        sections.forEach(id => {
            const section = document.getElementById(id);
            if (section) {
                section.style.display = 'none';
            }
        });
        
        // Show target section
        const targetSection = document.getElementById(sectionId);
        if (targetSection) {
            targetSection.style.display = 'flex';
        }
    }

    showModal() {
        const modal = document.getElementById('quit-modal');
        if (modal) {
            modal.style.display = 'flex';
        }
    }

    hideModal() {
        const modal = document.getElementById('quit-modal');
        if (modal) {
            modal.style.display = 'none';
        }
    }

    formatTime(seconds) {
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
    }

    truncateText(text, maxLength) {
        if (text.length <= maxLength) return text;
        return text.substring(0, maxLength) + '...';
    }
}

// Initialize the app when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new MindEaseApp();
});

// Handle page visibility change (pause audio when tab is hidden)
document.addEventListener('visibilitychange', () => {
    if (document.hidden && window.mindEaseApp && window.mindEaseApp.currentAudio) {
        window.mindEaseApp.currentAudio.pause();
        const playIcon = document.getElementById('play-icon');
        if (playIcon) {
            playIcon.className = 'fas fa-play';
        }
    }
});