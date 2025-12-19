
const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3001;

// MongoDB Connection Configuration
const uri = "mongodb+srv://nwekei:Kamsiyochukwu%40Isilove1@cluster0.pt6uw0i.mongodb.net/";
const dbName = "oncallr";

let db;
const client = new MongoClient(uri);

// Middleware
app.use(cors());
app.use(express.json());

// Database Connection Logic
async function connectDb() {
  try {
    await client.connect();
    db = client.db(dbName);
    console.log("🚀 Server connected to MongoDB Cluster0 (pt6uw0i)");
  } catch (err) {
    console.error("❌ MongoDB Connection Error:", err);
    process.exit(1);
  }
}

// --- API ROUTES ---

// 1. Health & Cluster Status
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    database: db ? 'connected' : 'disconnected',
    cluster: 'Cluster0.pt6uw0i.mongodb.net',
    timestamp: new Date()
  });
});

// 2. Nurses: Search and Filter
app.get('/api/nurses', async (req, res) => {
  try {
    const { lat, lng, specialty, search } = req.query;
    let query = { isOnline: true, isVerified: true };

    // Proximity Search (50 miles)
    if (lat && lng) {
      query.latLng = {
        $near: {
          $geometry: { type: "Point", coordinates: [parseFloat(lng), parseFloat(lat)] },
          $maxDistance: 80467 // ~50 miles in meters
        }
      };
    }

    // Specialty Filter
    if (specialty && specialty !== 'ALL') {
      query.expertise = specialty;
    }

    // Text Search
    if (search) {
      query.$text = { $search: search };
    }

    const nurses = await db.collection('nurses').find(query).toArray();
    res.json(nurses);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch practitioners O!" });
  }
});

// 3. Bookings: Create Deployment
app.post('/api/bookings', async (req, res) => {
  try {
    const booking = {
      ...req.body,
      createdAt: new Date(),
      status: 'WAITING_FOR_NURSE'
    };
    const result = await db.collection('bookings').insertOne(booking);
    res.status(201).json({ id: result.insertedId, ...booking });
  } catch (err) {
    res.status(500).json({ error: "Failed to create deployment O!" });
  }
});

// 4. Messages: Send and Receive
app.post('/api/messages', async (req, res) => {
  try {
    const message = {
      ...req.body,
      timestamp: new Date(),
      isRead: false
    };
    await db.collection('messages').insertOne(message);
    res.status(201).json(message);
  } catch (err) {
    res.status(500).json({ error: "Message delivery failed O!" });
  }
});

app.get('/api/messages/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const currentUserId = req.query.currentUserId;
    const history = await db.collection('messages').find({
      $or: [
        { senderId: currentUserId, receiverId: userId },
        { senderId: userId, receiverId: currentUserId }
      ]
    }).sort({ timestamp: 1 }).toArray();
    res.json(history);
  } catch (err) {
    res.status(500).json({ error: "Failed to retrieve history O!" });
  }
});

// Start Server
connectDb().then(() => {
  app.listen(PORT, () => {
    console.log(`📡 OnCallr Express Server listening on port ${PORT}`);
  });
});
