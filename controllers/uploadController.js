const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { uploadToS3 } = require('../utils/s3Uploader');

// Configure Multer for Local Storage
const storageLocal = multer.diskStorage({
    destination: (req, file, cb) => {
        const category = req.body.category || 'misc';
        const destFolder = path.join(__dirname, '..', 'uploads', category);

        // Ensure the directory exists
        if (!fs.existsSync(destFolder)) {
            fs.mkdirSync(destFolder, { recursive: true });
        }
        cb(null, destFolder);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + '-' + file.originalname);
    }
});

// Configure Multer for Memory Storage (used for S3)
const storageMemory = multer.memoryStorage();

// Multer instances
const uploadLocal = multer({ storage: storageLocal });
const uploadMemory = multer({ storage: storageMemory });

// The actual middleware exported depends on the env variable for the purpose of this setup
// More robust setups might decide this per-request, but we'll use a wrapper
const handleUploads = async (req, res) => {
    try {
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({ error: 'No files were uploaded.' });
        }

        const category = req.body.category || 'misc';
        const uploadTarget = process.env.UPLOAD_TARGET || 'local';
        const results = [];

        if (uploadTarget === 's3') {
            // Files are in memory, upload each to S3
            for (const file of req.files) {
                const s3Url = await uploadToS3(file, category);
                results.push({
                    originalName: file.originalname,
                    url: s3Url,
                    target: 's3'
                });
            }
        } else {
            // Files are already saved locally by Multer's diskStorage
            for (const file of req.files) {
                // Return a relative URL that the frontend can use or just a success message
                results.push({
                    originalName: file.originalname,
                    path: `/uploads/${category}/${file.filename}`,
                    target: 'local'
                });
            }
        }

        res.status(200).json({
            message: 'Files uploaded successfully.',
            files: results
        });
    } catch (error) {
        console.error('Upload Error:', error);
        res.status(500).json({ error: 'Failed to upload files.' });
    }
};

// We create a wrapper middleware to dynamically choose the multer storage
const uploadMiddleware = (req, res, next) => {
    const target = process.env.UPLOAD_TARGET || 'local';
    // Decide which multer to use. We use .array('files') expecting the frontend input to be named 'files'
    if (target === 's3') {
        uploadMemory.array('files')(req, res, next);
    } else {
        uploadLocal.array('files')(req, res, next);
    }
};

module.exports = {
    handleUploads,
    uploadMiddleware
};
