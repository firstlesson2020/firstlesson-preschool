// admin.js — Handles file selection, drag-and-drop, and upload logic

(function () {
    // Auth guard
    // Bypass redirect if running locally (file://) to allow UI preview
    if (!localStorage.getItem('adminToken') && window.location.protocol !== 'file:') {
        window.location.href = '/admin/';
        return;
    }

    // DOM References
    const dropZone = document.getElementById('dropZone');
    const fileInput = document.getElementById('fileInput');
    const fileList = document.getElementById('fileList');
    const uploadForm = document.getElementById('uploadForm');
    const uploadBtn = document.getElementById('uploadBtn');
    const progressBar = document.getElementById('progressBar');
    const progressArea = document.getElementById('uploadProgress');
    const statusMessage = document.getElementById('statusMsg');
    const uploadHistory = document.getElementById('uploadHistory');
    const logoutBtn = document.getElementById('logoutBtn');

    // DataTransfer to hold all selected files (allows adding/removing dynamically)
    let selectedFiles = [];

    // ---- Drag & Drop Events ----
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('dragover');
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('dragover');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        addFiles(e.dataTransfer.files);
    });

    // ---- File Input Change ----
    fileInput.addEventListener('change', (e) => {
        addFiles(e.target.files);
        // Reset input so the same file can be re-selected if removed
        fileInput.value = '';
    });

    // ---- Helper: Add Files to List ----
    function addFiles(newFiles) {
        for (const file of newFiles) {
            selectedFiles.push(file);
        }
        renderFileList();
    }

    // ---- Helper: Remove File ----
    function removeFile(index) {
        selectedFiles.splice(index, 1);
        renderFileList();
    }

    // ---- Render the File List ----
    function renderFileList() {
        fileList.innerHTML = '';

        if (selectedFiles.length === 0) {
            uploadBtn.style.display = 'none';
            return;
        }

        uploadBtn.style.display = 'block';

        selectedFiles.forEach((file, idx) => {
            const item = document.createElement('div');
            item.className = 'file-item';
            item.innerHTML = `
                <span class="file-name">${file.name}</span>
                <span class="file-size">${formatFileSize(file.size)}</span>
                <button type="button" class="remove-file" data-index="${idx}" title="Remove">✕</button>
            `;
            fileList.appendChild(item);
        });

        // Attach remove handlers
        document.querySelectorAll('.remove-file').forEach(btn => {
            btn.addEventListener('click', () => {
                removeFile(parseInt(btn.dataset.index));
            });
        });
    }

    // ---- Format File Size ----
    function formatFileSize(bytes) {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / 1048576).toFixed(1) + ' MB';
    }

    // ---- Upload Form Submission ----
    uploadForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        if (selectedFiles.length === 0) {
            alert('Please select at least one file.');
            return;
        }

        const categoryEl = document.querySelector('input[name="category"]:checked');
        const category = categoryEl ? categoryEl.value : 'misc';

        // Show progress area
        progressArea.style.display = 'block';
        progressBar.style.width = '0%';
        statusMessage.textContent = 'Preparing uploads...';
        statusMessage.className = '';
        uploadBtn.disabled = true;

        let uploadedCount = 0;
        const totalFiles = selectedFiles.length;
        const results = [];

        try {
            for (let i = 0; i < selectedFiles.length; i++) {
                const file = selectedFiles[i];
                statusMessage.textContent = `Processing ${i + 1} of ${totalFiles}: ${file.name}`;

                // 1. Get Pre-signed URL from Lambda (Secured by Cognito Authorizer)
                const presignedRes = await fetch('/api/presigned-url', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${localStorage.getItem('adminToken')}`
                    },
                    body: JSON.stringify({
                        fileName: file.name,
                        fileType: file.type || 'application/octet-stream',
                        category: category
                    })
                });

                if (!presignedRes.ok) throw new Error('Failed to get upload URL');
                const { uploadUrl, fileKey } = await presignedRes.json();

                // 2. Upload file directly to S3 via PUT
                await new Promise((resolve, reject) => {
                    const xhr = new XMLHttpRequest();
                    xhr.open('PUT', uploadUrl, true);
                    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');

                    xhr.upload.addEventListener('progress', (e) => {
                        if (e.lengthComputable) {
                            // Calculate overall progress
                            const filePercent = (e.loaded / e.total) * 100;
                            const overallPercent = Math.round(((uploadedCount * 100) + filePercent) / totalFiles);
                            progressBar.style.width = overallPercent + '%';
                            statusMessage.textContent = `Uploading ${file.name}... ${Math.round(filePercent)}%`;
                        }
                    });

                    xhr.onload = () => {
                        if (xhr.status === 200) {
                            uploadedCount++;
                            results.push({
                                originalName: file.name,
                                url: uploadUrl.split('?')[0],
                                target: 's3'
                            });
                            resolve();
                        } else {
                            reject(new Error(`Upload failed for ${file.name}`));
                        }
                    };

                    xhr.onerror = () => reject(new Error(`Network error on ${file.name}`));
                    xhr.send(file);
                });
            }

            statusMessage.textContent = `✅ ${uploadedCount} file(s) uploaded successfully!`;
            statusMessage.className = 'status-success';
            addToHistory(results, category);
            selectedFiles = [];
            renderFileList();

        } catch (err) {
            console.error('Upload error:', err);
            statusMessage.textContent = `❌ Error: ${err.message}`;
            statusMessage.className = 'status-error';
        } finally {
            uploadBtn.disabled = false;
        }
    });

    // ---- Upload History ----
    let historyInitialized = false;

    function addToHistory(files, category) {
        if (!historyInitialized) {
            uploadHistory.innerHTML = '';
            historyInitialized = true;
        }

        files.forEach(file => {
            const item = document.createElement('div');
            item.className = 'file-item';

            const isS3 = file.target === 's3';
            const locationHTML = isS3
                ? `<a href="${file.url}" target="_blank" style="color: var(--primary); font-size:0.8rem; font-weight: 600;">View on S3</a>`
                : `<span style="color: #A0AEC0; font-size:0.8rem;">${file.path}</span>`;

            item.innerHTML = `
                <span class="file-name">${file.originalName}</span>
                <span style="font-size:0.75rem; color: #A0AEC0; text-transform: uppercase;">${category}</span>
                ${locationHTML}
            `;
            uploadHistory.prepend(item);
        });
    }

    // ---- Logout ----
    logoutBtn.addEventListener('click', () => {
        localStorage.removeItem('adminToken');
        window.location.href = 'index.html';
    });

})();
