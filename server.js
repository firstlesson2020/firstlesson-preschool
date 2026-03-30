const express = require('express');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
require('dotenv').config();

const { uploadToS3 } = require('./utils/s3Uploader');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files from the 'public' directory
app.use(express.static(path.join(__dirname, 'public')));
// Serve uploaded files statically for local testing
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Simple Auth endpoint (Mock)
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    // In a real app, validate against a database
    if (username === 'admin' && password === 'admin123') {
        res.json({ success: true, token: 'mock-jwt-token' });
    } else {
        res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
});

// Setup Multer storage engines
const uploadLocal = multer({
    storage: multer.diskStorage({
        destination: (req, file, cb) => {
            const category = req.body.category || 'misc';
            const destFolder = path.join(__dirname, 'uploads', category);
            if (!fs.existsSync(destFolder)) {
                fs.mkdirSync(destFolder, { recursive: true });
            }
            cb(null, destFolder);
        },
        filename: (req, file, cb) => {
            const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
            cb(null, uniqueSuffix + '-' + file.originalname);
        }
    })
});

const uploadMemory = multer({ storage: multer.memoryStorage() });

// Dynamic middleware selection based on ENV
const dynamicUpload = (req, res, next) => {
    const target = process.env.UPLOAD_TARGET || 'local';
    if (target === 's3') {
        uploadMemory.array('files')(req, res, next);
    } else {
        uploadLocal.array('files')(req, res, next);
    }
};

// Upload endpoint
app.post('/api/upload', dynamicUpload, async (req, res) => {
    try {
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({ error: 'No files were uploaded.' });
        }

        const category = req.body.category || 'misc';
        const target = process.env.UPLOAD_TARGET || 'local';
        const results = [];

        if (target === 's3') {
            for (const file of req.files) {
                const s3Url = await uploadToS3(file, category);
                results.push({
                    originalName: file.originalname,
                    url: s3Url,
                    target: 's3'
                });
            }
        } else {
            for (const file of req.files) {
                results.push({
                    originalName: file.originalname,
                    path: `/uploads/${category}/${file.filename}`,
                    target: 'local'
                });
            }
        }

        res.status(200).json({
            message: 'Files uploaded successfully',
            files: results
        });
    } catch (error) {
        console.error('Upload error:', error);
        res.status(500).json({ error: 'Failed to process uploads' });
    }
});

// Start server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
    console.log(`Current upload target: ${process.env.UPLOAD_TARGET || 'local'}`);
});
