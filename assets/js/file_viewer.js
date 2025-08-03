// Universal File Handler - Node.js Backend
const express = require('express');
const multer = require('multer');
const csv = require('csv-parser');
const fs = require('fs');
const path = require('path');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/') // Make sure this directory exists
    },
    filename: function (req, file, cb) {
        cb(null, Date.now() + '-' + file.originalname)
    }
});

const upload = multer({ storage: storage });

// File upload route
router.post('/upload', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).send('No file uploaded');
        }

        const filePath = req.file.path;
        const fileName = req.file.originalname;
        const mimeType = req.file.mimetype;
        const fileSize = req.file.size;
        
        // Determine file type and process accordingly
        const fileData = await processFile(filePath, fileName, mimeType, fileSize);
        
        res.render('file_viewer', fileData);
    } catch (error) {
        console.error('Error processing file:', error);
        res.status(500).send('Error processing file');
    }
});

// Function to process different file types
async function processFile(filePath, fileName, mimeType, fileSize) {
    const fileExtension = path.extname(fileName).toLowerCase();
    
    let fileData = {
        fileName: fileName,
        filePath: `/uploads/${path.basename(filePath)}`,
        mimeType: mimeType,
        fileSize: formatFileSize(fileSize),
        isSearchable: false,
        length: 0,
        data: [],
        head: []
    };

    try {
        if (mimeType === 'text/csv' || fileExtension === '.csv') {
            // Process CSV file
            fileData = await processCSV(filePath, fileData);
            fileData.fileType = 'CSV';
            fileData.isSearchable = true;
            
        } else if (mimeType === 'application/json' || fileExtension === '.json') {
            // Process JSON file
            fileData = await processJSON(filePath, fileData);
            fileData.fileType = 'JSON';
            fileData.isSearchable = true;
            
        } else if (mimeType.startsWith('text/') || ['.txt', '.md', '.log'].includes(fileExtension)) {
            // Process text file
            fileData = await processText(filePath, fileData);
            fileData.fileType = 'TEXT';
            fileData.isSearchable = true;
            
        } else if (mimeType.startsWith('image/')) {
            // Process image file
            fileData.fileType = 'IMAGE';
            
        } else if (mimeType.startsWith('video/')) {
            // Process video file
            fileData.fileType = 'VIDEO';
            
        } else if (mimeType.startsWith('audio/')) {
            // Process audio file
            fileData.fileType = 'AUDIO';
            
        } else if (mimeType === 'application/pdf') {
            // Process PDF file
            fileData.fileType = 'PDF';
            
        } else {
            // Unsupported file type
            fileData.fileType = 'UNSUPPORTED';
        }
        
    } catch (error) {
        console.error('Error processing file content:', error);
        fileData.fileType = 'ERROR';
    }

    return fileData;
}

// Process CSV files
function processCSV(filePath, fileData) {
    return new Promise((resolve, reject) => {
        const results = [];
        let headers = [];
        
        fs.createReadStream(filePath)
            .pipe(csv())
            .on('headers', (headerList) => {
                headers = headerList;
            })
            .on('data', (data) => {
                results.push(data);
            })
            .on('end', () => {
                fileData.data = results;
                fileData.head = headers;
                fileData.length = results.length;
                resolve(fileData);
            })
            .on('error', reject);
    });
}

// Process JSON files
async function processJSON(filePath, fileData) {
    const content = fs.readFileSync(filePath, 'utf8');
    const jsonData = JSON.parse(content);
    
    // Flatten JSON to key-value pairs for table display
    const flattenedData = [];
    
    function flatten(obj, prefix = '') {
        for (let key in obj) {
            const fullKey = prefix ? `${prefix}.${key}` : key;
            if (typeof obj[key] === 'object' && obj[key] !== null && !Array.isArray(obj[key])) {
                flatten(obj[key], fullKey);
            } else {
                flattenedData.push({
                    key: fullKey,
                    value: Array.isArray(obj[key]) ? JSON.stringify(obj[key]) : String(obj[key])
                });
            }
        }
    }
    
    flatten(jsonData);
    
    fileData.data = flattenedData;
    fileData.head = ['Key', 'Value'];
    fileData.length = flattenedData.length;
    
    return fileData;
}

// Process text files
async function processText(filePath, fileData) {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n').filter(line => line.trim() !== '');
    
    fileData.data = lines;
    fileData.head = ['Line', 'Content'];
    fileData.length = lines.length;
    
    return fileData;
}

// Helper function to format file size
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Route to display file viewer (for direct access)
router.get('/viewer/:filename', async (req, res) => {
    try {
        const filename = req.params.filename;
        const filePath = path.join('uploads', filename);
        
        if (!fs.existsSync(filePath)) {
            return res.status(404).send('File not found');
        }
        
        const stats = fs.statSync(filePath);
        const mimeType = getMimeType(filename);
        
        const fileData = await processFile(filePath, filename, mimeType, stats.size);
        
        res.render('file_viewer', fileData);
    } catch (error) {
        console.error('Error displaying file:', error);
        res.status(500).send('Error displaying file');
    }
});

// Helper function to get MIME type from filename
function getMimeType(filename) {
    const ext = path.extname(filename).toLowerCase();
    const mimeTypes = {
        '.csv': 'text/csv',
        '.json': 'application/json',
        '.txt': 'text/plain',
        '.md': 'text/markdown',
        '.log': 'text/plain',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.gif': 'image/gif',
        '.pdf': 'application/pdf',
        '.mp4': 'video/mp4',
        '.webm': 'video/webm',
        '.mp3': 'audio/mpeg',
        '.wav': 'audio/wav'
    };
    return mimeTypes[ext] || 'application/octet-stream';
}

module.exports = router;