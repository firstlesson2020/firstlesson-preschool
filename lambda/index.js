const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const { SNSClient, PublishCommand } = require("@aws-sdk/client-sns");
const crypto = require("crypto");

const s3Client = new S3Client({ region: process.env.AWS_REGION || "ap-south-1" });
const snsClient = new SNSClient({ region: process.env.AWS_REGION || "ap-south-1" });

const CATEGORY_S3_PREFIX = {
    photos: 'gallery/photos',
    activities: 'gallery/activities',
    achievements: 'gallery/achievements'
};

exports.handler = async (event) => {
    console.log("Event:", JSON.stringify(event));

    const path = event.rawPath || event.path;
    const method = event.requestContext?.http?.method || event.httpMethod;

    // CORS headers for API Gateway
    const headers = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Content-Type,Authorization",
        "Access-Control-Allow-Methods": "OPTIONS,POST,GET"
    };

    if (method === "OPTIONS") {
        return { statusCode: 200, headers };
    }

    try {
        // --- PRESIGNED URL ENDPOINT ---
        if (path.endsWith("/presigned-url") && method === "POST") {
            const body = JSON.parse(event.body || "{}");
            const { fileName, fileType, category } = body;

            if (!fileName || !fileType || !category) {
                return {
                    statusCode: 400,
                    headers,
                    body: JSON.stringify({ error: "Missing required fields: fileName, fileType, category" })
                };
            }

            const prefix = CATEGORY_S3_PREFIX[category] || `gallery/${category}`;
            const uniqueFileName = `${crypto.randomBytes(8).toString("hex")}-${fileName}`;
            const key = `${prefix}/${uniqueFileName}`;

            const command = new PutObjectCommand({
                Bucket: process.env.AWS_S3_BUCKET_NAME,
                Key: key,
                ContentType: fileType
            });

            // URL expires in 5 minutes (300 seconds)
            const signedUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 });

            return {
                statusCode: 200,
                headers,
                body: JSON.stringify({
                    uploadUrl: signedUrl,
                    fileKey: key,
                    fileName: uniqueFileName
                })
            };
        }

        // --- ENQUIRY FORM SUBMIT ENDPOINT ---
        if (path.endsWith("/submit") && method === "POST") {
            let bodyObj = {};
            let rawBody = event.isBase64Encoded && event.body ? Buffer.from(event.body, 'base64').toString('utf8') : (event.body || "");

            try {
                // Try JSON first
                if (rawBody) bodyObj = JSON.parse(rawBody);
            } catch (e) {
                // Fallback to URL-encoded form data
                const querystring = require('querystring');
                bodyObj = querystring.parse(rawBody);
            }

            // Collect all fields dynamically so we don't miss anything regardless of what the HTML inputs are named
            const allFields = Object.keys(bodyObj).length > 0
                ? Object.entries(bodyObj).map(([key, value]) => `${key.toUpperCase()}: ${value}`).join('\n')
                : `(No data found. Raw received: ${rawBody})`;

            console.log("New Enquiry Received:", bodyObj);

            // Send instant email to the Admin via SNS Topic
            if (process.env.SNS_TOPIC_ARN) {
                const message = `
New Preschool Enquiry Received!

${allFields}

(Please reach out to this parent directly via phone or WhatsApp)
                `;

                try {
                    const publishCommand = new PublishCommand({
                        TopicArn: process.env.SNS_TOPIC_ARN,
                        Subject: `New Enquiry from ${bodyObj.name || bodyObj.fullName || 'Website'}!`,
                        Message: message.trim()
                    });
                    await snsClient.send(publishCommand);
                    console.log("SNS alert successfully sent to Admin.");
                } catch (snsErr) {
                    console.error("Failed to send SNS Email alert:", snsErr);
                }
            }

            return {
                statusCode: 200,
                headers,
                body: JSON.stringify({
                    success: true,
                    message: "Thank you for your enquiry. We will get back to you shortly!"
                })
            };
        }

        return {
            statusCode: 404,
            headers,
            body: JSON.stringify({ error: "Not Found" })
        };

    } catch (error) {
        console.error("Lambda Error:", error);
        return {
            statusCode: 500,
            headers,
            body: JSON.stringify({ error: "Internal Server Error" })
        };
    }
};
