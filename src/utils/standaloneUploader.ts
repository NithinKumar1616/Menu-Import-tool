/**
 * Standalone HTML Uploader Generator
 * Creates a self-contained HTML file that can upload items directly
 */
import { CatalogAPIItem } from '../types';

export function generateStandaloneUploaderHTML(
  items: CatalogAPIItem[],
  endpoint: string,
  headers: Record<string, string>
): string {
  const itemsJSON = JSON.stringify(items, null, 2);
  const endpointJSON = JSON.stringify(endpoint);
  const headersJSON = JSON.stringify(headers);

  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Menu Items Uploader</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            padding: 20px;
            min-height: 100vh;
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
            background: white;
            border-radius: 20px;
            padding: 30px;
            box-shadow: 0 20px 60px rgba(0,0,0,0.3);
        }
        h1 {
            color: #333;
            margin-bottom: 10px;
            font-size: 2em;
        }
        .subtitle {
            color: #666;
            margin-bottom: 30px;
        }
        .controls {
            display: flex;
            gap: 15px;
            margin-bottom: 30px;
            flex-wrap: wrap;
        }
        button {
            padding: 12px 24px;
            border: none;
            border-radius: 8px;
            font-size: 16px;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.3s;
        }
        .btn-primary {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
        }
        .btn-primary:hover {
            transform: translateY(-2px);
            box-shadow: 0 5px 15px rgba(102, 126, 234, 0.4);
        }
        .btn-success {
            background: #10b981;
            color: white;
        }
        .btn-danger {
            background: #ef4444;
            color: white;
        }
        .btn-secondary {
            background: #6b7280;
            color: white;
        }
        button:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }
        .stats {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 15px;
            margin-bottom: 30px;
        }
        .stat-card {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 20px;
            border-radius: 12px;
            text-align: center;
        }
        .stat-value {
            font-size: 2em;
            font-weight: bold;
            margin-bottom: 5px;
        }
        .stat-label {
            font-size: 0.9em;
            opacity: 0.9;
        }
        .items-list {
            max-height: 500px;
            overflow-y: auto;
            border: 2px solid #e5e7eb;
            border-radius: 12px;
            padding: 15px;
        }
        .item-card {
            background: #f9fafb;
            border: 2px solid #e5e7eb;
            border-radius: 8px;
            padding: 15px;
            margin-bottom: 10px;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        .item-name {
            font-weight: 600;
            color: #333;
        }
        .item-status {
            padding: 5px 12px;
            border-radius: 6px;
            font-size: 0.85em;
            font-weight: 600;
        }
        .status-pending {
            background: #fbbf24;
            color: #78350f;
        }
        .status-uploading {
            background: #3b82f6;
            color: white;
        }
        .status-success {
            background: #10b981;
            color: white;
        }
        .status-error {
            background: #ef4444;
            color: white;
        }
        .log {
            background: #1f2937;
            color: #10b981;
            padding: 15px;
            border-radius: 8px;
            font-family: 'Courier New', monospace;
            font-size: 0.85em;
            max-height: 200px;
            overflow-y: auto;
            margin-top: 20px;
        }
        .log-entry {
            margin-bottom: 5px;
        }
        .log-error {
            color: #ef4444;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>🚀 Menu Items Uploader</h1>
        <p class="subtitle">Standalone uploader - No CORS issues!</p>
        
        <div class="stats">
            <div class="stat-card">
                <div class="stat-value" id="totalItems">${items.length}</div>
                <div class="stat-label">Total Items</div>
            </div>
            <div class="stat-card">
                <div class="stat-value" id="successCount">0</div>
                <div class="stat-label">Success</div>
            </div>
            <div class="stat-card">
                <div class="stat-value" id="errorCount">0</div>
                <div class="stat-label">Errors</div>
            </div>
            <div class="stat-card">
                <div class="stat-value" id="pendingCount">${items.length}</div>
                <div class="stat-label">Pending</div>
            </div>
        </div>

        <div class="controls">
            <button class="btn-primary" onclick="uploadAll()">📤 Upload All Items</button>
            <button class="btn-secondary" onclick="uploadOneByOne()">📤 Upload One by One</button>
            <button class="btn-danger" onclick="resetAll()">🔄 Reset</button>
        </div>

        <div class="items-list" id="itemsList"></div>
        
        <div class="log" id="log"></div>
    </div>

    <script>
        const items = ${itemsJSON};
        const endpoint = ${endpointJSON};
        const headers = ${headersJSON};
        
        let uploadStatus = items.map((_, i) => ({ index: i, status: 'pending', error: null }));
        let isUploading = false;

        function log(message, isError = false) {
            const logDiv = document.getElementById('log');
            const entry = document.createElement('div');
            entry.className = 'log-entry' + (isError ? ' log-error' : '');
            entry.textContent = new Date().toLocaleTimeString() + ' - ' + message;
            logDiv.appendChild(entry);
            logDiv.scrollTop = logDiv.scrollHeight;
        }

        function updateStats() {
            const success = uploadStatus.filter(s => s.status === 'success').length;
            const error = uploadStatus.filter(s => s.status === 'error').length;
            const pending = uploadStatus.filter(s => s.status === 'pending').length;
            
            document.getElementById('successCount').textContent = success;
            document.getElementById('errorCount').textContent = error;
            document.getElementById('pendingCount').textContent = pending;
        }

        function renderItems() {
            const list = document.getElementById('itemsList');
            list.innerHTML = '';
            items.forEach((item, index) => {
                const status = uploadStatus[index];
                const card = document.createElement('div');
                card.className = 'item-card';
                card.innerHTML = \`
                    <div>
                        <div class="item-name">\${item.name || 'Unnamed Item'}</div>
                        <div style="font-size: 0.85em; color: #666; margin-top: 5px;">
                            \${status.error ? 'Error: ' + status.error.substring(0, 50) : ''}
                        </div>
                    </div>
                    <div class="item-status status-\${status.status}">
                        \${status.status === 'pending' ? '⏳ Pending' : 
                          status.status === 'uploading' ? '⏳ Uploading...' : 
                          status.status === 'success' ? '✅ Success' : 
                          '❌ Error'}
                    </div>
                \`;
                list.appendChild(card);
            });
        }

        async function uploadItem(index) {
            if (isUploading && uploadStatus[index].status !== 'pending') return;
            
            uploadStatus[index].status = 'uploading';
            uploadStatus[index].error = null;
            renderItems();
            updateStats();

            const item = items[index];
            log(\`Uploading: \${item.name}\`);

            try {
                const response = await fetch(endpoint, {
                    method: 'POST',
                    headers: headers,
                    body: JSON.stringify(item),
                });

                const responseText = await response.text();
                
                if (response.ok) {
                    uploadStatus[index].status = 'success';
                    log(\`✅ Success: \${item.name}\`);
                } else {
                    uploadStatus[index].status = 'error';
                    let errorMsg = 'Unknown error';
                    try {
                        const errorData = JSON.parse(responseText);
                        errorMsg = errorData.message || errorData.error || responseText;
                    } catch {
                        errorMsg = responseText || \`HTTP \${response.status}\`;
                    }
                    uploadStatus[index].error = errorMsg;
                    log(\`❌ Error: \${item.name} - \${errorMsg}\`, true);
                }
            } catch (error) {
                uploadStatus[index].status = 'error';
                uploadStatus[index].error = error.message;
                log(\`❌ Network Error: \${item.name} - \${error.message}\`, true);
            }

            renderItems();
            updateStats();
        }

        async function uploadAll() {
            if (isUploading) {
                alert('Upload already in progress!');
                return;
            }
            isUploading = true;
            log('Starting batch upload...');
            
            for (let i = 0; i < items.length; i++) {
                await uploadItem(i);
                // Small delay between requests
                if (i < items.length - 1) {
                    await new Promise(resolve => setTimeout(resolve, 500));
                }
            }
            
            isUploading = false;
            log('Upload complete!');
        }

        async function uploadOneByOne() {
            if (isUploading) {
                alert('Upload already in progress!');
                return;
            }
            
            const pending = uploadStatus.filter(s => s.status === 'pending');
            if (pending.length === 0) {
                alert('No pending items to upload!');
                return;
            }
            
            isUploading = true;
            log('Starting one-by-one upload...');
            
            for (const status of pending) {
                await uploadItem(status.index);
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
            
            isUploading = false;
            log('One-by-one upload complete!');
        }

        function resetAll() {
            if (isUploading) {
                alert('Please wait for current upload to finish!');
                return;
            }
            uploadStatus = items.map((_, i) => ({ index: i, status: 'pending', error: null }));
            renderItems();
            updateStats();
            document.getElementById('log').innerHTML = '';
            log('Reset complete. Ready to upload again.');
        }

        // Initialize
        renderItems();
        updateStats();
        log('Uploader ready! Click "Upload All Items" to start.');
    </script>
</body>
</html>`;
}

export function downloadStandaloneUploader(
  html: string,
  filename: string = 'menu-uploader.html'
): void {
  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}


