require('dotenv').config();
const express = require('express');
const axios = require('axios');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});

// Middleware
app.use(limiter);
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// Set Pug as template engine
app.set('view engine', 'pug');
app.set('views', './views');

// Routes
app.get('/', (req, res) => {
  res.render('index', { title: 'Home' });
});

app.get('/session', (req, res) => {
  res.render('session', { title: 'Meditation Session' });
});

// Generate meditation guide using Gemini API
app.post('/api/generate-meditation', async (req, res) => {
  try {
    const { mood, duration } = req.body;
    
    if (!mood || !duration) {
      return res.status(400).json({ error: 'Mood and duration are required' });
    }

    const prompt = `Create a personalized ${duration}-minute meditation guide for someone feeling "${mood}". 
    Include:
    1. A brief welcome and acknowledgment of their current state
    2. Step-by-step breathing instructions
    3. Mindfulness techniques appropriate for their mood
    4. A gentle closing
    
    Keep it calming, supportive, and appropriate for the time duration. Format as structured text with clear sections.`;

    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        contents: [{
          parts: [{
            text: prompt
          }]
        }]
      },
      {
        headers: {
          'Content-Type': 'application/json',
        }
      }
    );

    const meditationGuide = response.data.candidates[0].content.parts[0].text;
    res.json({ success: true, guide: meditationGuide });

  } catch (error) {
    console.error('Gemini API Error:', error.response?.data || error.message);
    res.status(500).json({ 
      error: 'Failed to generate meditation guide',
      details: error.response?.data?.error?.message || error.message
    });
  }
});

// Get meditation sounds using Freesound API (with fallback to mock data)
app.post('/api/get-sounds', async (req, res) => {
  try {
    const { mood, duration } = req.body;
    
    if (!mood || !duration) {
      return res.status(400).json({ error: 'Mood and duration are required' });
    }

    // Try to use real Freesound API first
    if (process.env.FREESOUND_API_KEY && process.env.FREESOUND_API_KEY.length > 20) {
      try {
        // Map moods to search terms
        const moodToSounds = {
          'stressed': 'rain forest calm peaceful',
          'anxious': 'ocean waves meditation calm',
          'sad': 'gentle piano nature birds',
          'tired': 'soft ambient meditation sleep',
          'angry': 'flowing water zen meditation',
          'happy': 'birds chirping nature positive',
          'peaceful': 'meditation bells ambient calm',
          'overwhelmed': 'white noise calm peaceful',
          'default': 'meditation ambient nature calm'
        };

        // Get relevant search terms based on mood
        let searchQuery = moodToSounds.default;
        for (const [key, value] of Object.entries(moodToSounds)) {
          if (mood.toLowerCase().includes(key)) {
            searchQuery = value;
            break;
          }
        }

        const response = await axios.get('https://freesound.org/apiv2/search/text/', {
          params: {
            query: searchQuery,
            filter: `duration:[${Math.max(60, duration * 60 - 300)} TO ${duration * 60 + 300}]`,
            sort: 'score',
            fields: 'id,name,previews,duration,username,tags,description',
            page_size: 10
          },
          headers: {
            'Authorization': `Token ${process.env.FREESOUND_API_KEY}`
          }
        });

        const sounds = response.data.results.map(sound => ({
          id: sound.id,
          name: sound.name,
          preview: sound.previews['preview-hq-mp3'],
          duration: Math.round(sound.duration),
          username: sound.username,
          tags: sound.tags,
          description: sound.description
        }));

        return res.json({ success: true, sounds });
      } catch (freesoundError) {
        console.log('Freesound API failed, using mock data:', freesoundError.message);
      }
    }

    // Fallback to mock data
    const mockSounds = [
      {
        id: 1,
        name: "Peaceful Rain Sounds",
        preview: "https://www.soundjay.com/misc/sounds-1/rain.mp3",
        duration: Math.max(300, duration * 60),
        username: "naturesounds",
        tags: ["rain", "peaceful", "meditation"],
        description: "Gentle rain sounds for relaxation"
      },
      {
        id: 2,
        name: "Ocean Waves",
        preview: "https://www.soundjay.com/misc/sounds-1/ocean.mp3",
        duration: Math.max(300, duration * 60),
        username: "oceanlover",
        tags: ["ocean", "waves", "calm"],
        description: "Soothing ocean waves"
      },
      {
        id: 3,
        name: "Forest Birds",
        preview: "https://www.soundjay.com/misc/sounds-1/birds.mp3",
        duration: Math.max(300, duration * 60),
        username: "birdwatcher",
        tags: ["birds", "forest", "nature"],
        description: "Chirping birds in the forest"
      },
      {
        id: 4,
        name: "Meditation Bell",
        preview: "https://www.soundjay.com/misc/sounds-1/bell.mp3",
        duration: Math.max(120, duration * 60),
        username: "zenmaster",
        tags: ["bell", "meditation", "zen"],
        description: "Traditional meditation bell"
      },
      {
        id: 5,
        name: "Gentle Wind",
        preview: "https://www.soundjay.com/misc/sounds-1/wind.mp3",
        duration: Math.max(300, duration * 60),
        username: "windwhisperer",
        tags: ["wind", "gentle", "peaceful"],
        description: "Soft wind through trees"
      }
    ];

    // Filter sounds based on mood
    let filteredSounds = mockSounds;
    const moodLower = mood.toLowerCase();
    
    if (moodLower.includes('stress') || moodLower.includes('anxious')) {
      filteredSounds = mockSounds.filter(sound => 
        sound.tags.includes('rain') || sound.tags.includes('ocean') || sound.tags.includes('peaceful')
      );
    } else if (moodLower.includes('sad') || moodLower.includes('tired')) {
      filteredSounds = mockSounds.filter(sound => 
        sound.tags.includes('birds') || sound.tags.includes('gentle') || sound.tags.includes('peaceful')
      );
    } else if (moodLower.includes('angry') || moodLower.includes('frustrated')) {
      filteredSounds = mockSounds.filter(sound => 
        sound.tags.includes('ocean') || sound.tags.includes('bell') || sound.tags.includes('wind')
      );
    }

    // Ensure we have at least some sounds
    if (filteredSounds.length === 0) {
      filteredSounds = mockSounds.slice(0, 3);
    }

    res.json({ success: true, sounds: filteredSounds });

  } catch (error) {
    console.error('Sounds API Error:', error.message);
    res.status(500).json({ 
      error: 'Failed to fetch meditation sounds',
      details: error.message
    });
  }
});

// Test API endpoints
app.get('/api/test', (req, res) => {
  res.json({ 
    message: 'MindEase API is working!',
    timestamp: new Date().toISOString(),
    apis: {
      gemini: process.env.GEMINI_API_KEY ? 'Configured' : 'Missing',
      freesound: process.env.FREESOUND_API_KEY ? 'Configured' : 'Missing'
    }
  });
});

// Test Gemini API
app.get('/api/test-gemini', async (req, res) => {
  try {
    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        contents: [{
          parts: [{
            text: "Say 'Hello from MindEase!' in a calming way."
          }]
        }]
      }
    );
    
    res.json({ 
      success: true, 
      message: response.data.candidates[0].content.parts[0].text 
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: error.response?.data || error.message 
    });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).render('404', { title: 'Page Not Found' });
});

app.listen(PORT, () => {
  console.log(`🧘 MindEase server running on port ${PORT}`);
  console.log(`🌐 Visit http://localhost:${PORT} to start your meditation journey`);
  console.log(`🔑 Gemini API: ${process.env.GEMINI_API_KEY ? '✅ Configured' : '❌ Missing'}`);
  console.log(`🔑 Freesound API: ${process.env.FREESOUND_API_KEY ? '✅ Configured' : '❌ Missing (will use mock data)'}`);
});