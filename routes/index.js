// Importing Packages
const express = require('express');
const router = express.Router();
const multer = require('multer');

// Importing Controllers
const homeController = require('../controllers/home_controller');
const fileController = require('../controllers/file_controller');

// Updated multer configuration to handle multiple files
const upload = multer({ 
    dest: 'uploads/files',
    // Optional: Add file size limit and file filter
    limits: {
        fileSize: 50 * 1024 * 1024, // 50MB limit per file
        files: 100 // Maximum 100 files at once
    },
    fileFilter: function (req, file, cb) {
        // Accept all file types (remove any restrictions)
        cb(null, true);
    }
});

// Making Routes
router.get('/', homeController.home);

// Updated route to handle both single and multiple file uploads
// Use .any() to handle dynamic field names or multiple files with same name
router.post('/upload', upload.any(), fileController.upload);

router.get('/view/:id', fileController.view);
router.get('/download/:id', fileController.download); // New download route for non-CSV files
router.get('/delete/:id', fileController.delete);
router.get('/delete/folder/:uploadId', fileController.deleteFolder); // New route to delete entire folders

module.exports = router;