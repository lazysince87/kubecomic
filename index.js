const express = require('express');
const morgan = require('morgan');
const mongoose = require('mongoose');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://mongo-service:27017/kubecomic';

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Multer config for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp/;
    const ext = allowed.test(path.extname(file.originalname).toLowerCase());
    const mime = allowed.test(file.mimetype);
    cb(null, ext && mime);
  }
});

// Mongoose Comic schema
const comicSchema = new mongoose.Schema({
  title: { type: String, required: true },
  chapter: { type: Number, required: true },
  chapterTitle: { type: String, required: true },
  author: { type: String, default: 'Unknown' },
  pages: { type: Number, default: 0 },
  releaseDate: { type: String, default: () => new Date().toISOString().split('T')[0] },
  synopsis: { type: String, default: '' },
  thumbnailUrl: { type: String, default: '' },
  status: { type: String, enum: ['draft', 'published'], default: 'draft' },
  createdAt: { type: Date, default: Date.now }
});

const Comic = mongoose.model('Comic', comicSchema);

// Middleware
app.use(morgan('combined'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend
app.use(express.static(path.join(__dirname, 'public')));

// Serve uploaded files
app.use('/uploads', express.static(uploadsDir));

// ─── API Routes ────────────────────────────────────────

// Health check
app.get('/health', async (req, res) => {
  let dbStatus = 'disconnected';
  try {
    if (mongoose.connection.readyState === 1) dbStatus = 'connected';
  } catch (e) {
    dbStatus = 'error';
  }
  res.status(200).json({
    status: 'healthy',
    service: 'kubecomic-api',
    database: dbStatus,
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// List all comics
app.get('/api/comics', async (req, res) => {
  try {
    const comics = await Comic.find().sort({ chapter: 1 });
    res.json({ total: comics.length, comics });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch comics', message: err.message });
  }
});

// Get single comic
app.get('/api/comics/:id', async (req, res) => {
  try {
    const comic = await Comic.findById(req.params.id);
    if (!comic) return res.status(404).json({ error: 'Comic not found' });
    res.json(comic);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch comic', message: err.message });
  }
});

// Create comic with optional thumbnail upload
app.post('/api/comics', upload.single('thumbnail'), async (req, res) => {
  try {
    const data = { ...req.body };
    if (req.file) {
      data.thumbnailUrl = `/uploads/${req.file.filename}`;
    }
    if (data.chapter) data.chapter = Number(data.chapter);
    if (data.pages) data.pages = Number(data.pages);

    const comic = new Comic(data);
    await comic.save();
    res.status(201).json(comic);
  } catch (err) {
    res.status(400).json({ error: 'Failed to create comic', message: err.message });
  }
});

// Update comic
app.put('/api/comics/:id', upload.single('thumbnail'), async (req, res) => {
  try {
    const data = { ...req.body };
    if (req.file) {
      data.thumbnailUrl = `/uploads/${req.file.filename}`;
    }
    if (data.chapter) data.chapter = Number(data.chapter);
    if (data.pages) data.pages = Number(data.pages);

    const comic = await Comic.findByIdAndUpdate(req.params.id, data, { new: true });
    if (!comic) return res.status(404).json({ error: 'Comic not found' });
    res.json(comic);
  } catch (err) {
    res.status(400).json({ error: 'Failed to update comic', message: err.message });
  }
});

// Delete comic
app.delete('/api/comics/:id', async (req, res) => {
  try {
    const comic = await Comic.findByIdAndDelete(req.params.id);
    if (!comic) return res.status(404).json({ error: 'Comic not found' });
    res.json({ message: 'Comic deleted', comic });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete comic', message: err.message });
  }
});

// ─── Seed data ─────────────────────────────────────────
async function seedDatabase() {
  const count = await Comic.countDocuments();
  if (count === 0) {
    console.log('Seeding database with sample comics...');
    await Comic.insertMany([
      {
        title: 'The Kubernetes Chronicles',
        chapter: 1,
        chapterTitle: 'The Container Awakens',
        author: 'Kube Sensei',
        pages: 24,
        releaseDate: '2026-01-15',
        synopsis: 'A young developer discovers the power of container orchestration and sets out to tame the chaos of microservices.',
        status: 'published'
      },
      {
        title: 'The Kubernetes Chronicles',
        chapter: 2,
        chapterTitle: 'Replica Wars',
        author: 'Kube Sensei',
        pages: 28,
        releaseDate: '2026-02-01',
        synopsis: 'With pods falling left and right, our hero must master ReplicaSets to keep the system alive under heavy load.',
        status: 'published'
      },
      {
        title: 'The Kubernetes Chronicles',
        chapter: 3,
        chapterTitle: 'Service Mesh Saga',
        author: 'Kube Sensei',
        pages: 32,
        releaseDate: '2026-03-01',
        synopsis: 'The network grows complex. Ingress controllers and service meshes become the new battlefield.',
        status: 'draft'
      }
    ]);
    console.log('Database seeded!');
  }
}

// ─── Start server ──────────────────────────────────────
async function start() {
  try {
    console.log(`Connecting to MongoDB at ${MONGO_URI}...`);
    await mongoose.connect(MONGO_URI);
    console.log('MongoDB connected!');
    await seedDatabase();
  } catch (err) {
    console.error('MongoDB connection failed:', err.message);
    console.log('Running in memory-only mode (no persistence).');
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🚀 kubecomic API running on port ${PORT}`);
    console.log(`   Health:  http://localhost:${PORT}/health`);
    console.log(`   Comics:  http://localhost:${PORT}/api/comics`);
    console.log(`   Frontend: http://localhost:${PORT}\n`);
  });
}

start();
