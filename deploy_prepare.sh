#!/bin/bash

# This script prepares the Lambda deployment package
echo "📦 Preparing Lambda deployment package..."

cd lambda
npm install
zip -r ../admin-api-lambda.zip .
cd ..

echo "✅ Done! 'admin-api-lambda.zip' is ready to be uploaded to AWS Lambda."
echo "Steps:"
1. Go to AWS Lambda Console
2. Create/Select function
3. Click 'Upload from' -> '.zip file'
4. Select 'admin-api-lambda.zip'
