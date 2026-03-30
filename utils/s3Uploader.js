const { S3Client } = require('@aws-sdk/client-s3');
const { Upload } = require('@aws-sdk/lib-storage');
const crypto = require('crypto');
require('dotenv').config();

const s3Client = new S3Client({
    region: process.env.AWS_REGION,
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
    }
});

// Map dashboard categories to their actual S3 key prefixes
const CATEGORY_S3_PREFIX = {
    photos: 'gallery/photos',
    videos: 'gallery/videos',
    activities: 'gallery/activities',
    achievements: 'gallery/achievements'
};

const uploadToS3 = async (file, category) => {
    // Resolve the S3 prefix from the category, fallback to gallery/misc
    const prefix = CATEGORY_S3_PREFIX[category] || `gallery/${category}`;
    const uniqueFileName = `${crypto.randomBytes(16).toString('hex')}-${file.originalname}`;
    const key = `${prefix}/${uniqueFileName}`;

    try {
        const upload = new Upload({
            client: s3Client,
            params: {
                Bucket: process.env.AWS_S3_BUCKET_NAME,
                Key: key,
                Body: file.buffer,
                ContentType: file.mimetype,
            }
        });

        const result = await upload.done();
        // Construct the URL manually in case Location is not returned
        const url = result.Location ||
            `https://${process.env.AWS_S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
        return url;
    } catch (error) {
        console.error("Error uploading to S3:", error);
        throw error;
    }
};

module.exports = { uploadToS3 };

