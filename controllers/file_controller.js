// IMPORTING PACKAGE/MODELS
const fs = require('fs');
const csvParser = require('csv-parser');
const CSV = require('../models/csv'); // You might want to rename this model to "File" since it now handles all file types
const path = require('path');

// EXPORTING FUNCTION To upload files (multiple files of any type)
module.exports.upload = async function(req, res) {
    try {
        // Check if files are present (changed from req.file to req.files)
        if(!req.files || req.files.length === 0) {
            return res.status(400).send('No files were uploaded.');
        }

        console.log('Files received:', req.files.length);

        // Generate unique upload ID for this batch
        const uploadId = Date.now().toString();
        
        // Check if this is a folder upload by looking for webkitRelativePath
        const isfolderUpload = req.files.some(file => 
            file.originalname && file.originalname.includes('/')
        );
        
        let folderName = null;
        
        if (isfolderUpload) {
            // Extract folder name from the first file's path
            const firstFilePath = req.files[0].originalname;
            folderName = firstFilePath.split('/')[0];
            
            console.log('Folder upload detected:', folderName);
            
            // Create a folder entry
            await CSV.create({
                fileName: folderName,
                filePath: `folder_${uploadId}`,
                file: `folder_${uploadId}`,
                fileSize: 0,
                mimeType: 'folder',
                folderName: folderName,
                uploadId: uploadId,
                isFolder: true
            });
        }

        // Process each uploaded file
        const uploadedFiles = [];
        for (const file of req.files) {
            try {
                let relativePath = null;
                let displayFileName = file.originalname;
                
                // For folder uploads, extract relative path and clean filename
                if (isfolderUpload && file.originalname.includes('/')) {
                    relativePath = file.originalname;
                    // Keep the full path as fileName for folder files
                    displayFileName = file.originalname;
                }

                // Create file record in database
                let fileRecord = await CSV.create({
                    fileName: displayFileName,
                    filePath: file.path,
                    file: file.filename,
                    fileSize: file.size || 0,
                    mimeType: file.mimetype || 'unknown',
                    folderName: folderName, // This is key - all files in folder get the same folderName
                    relativePath: relativePath,
                    uploadId: uploadId,
                    isFolder: false
                });
                
                uploadedFiles.push(fileRecord);
                console.log('Saved file:', displayFileName, 'in folder:', folderName);
                
            } catch (fileError) {
                console.log('Error processing file:', file.originalname, fileError);
            }
        }

        console.log('Successfully uploaded files:', uploadedFiles.length);
        if (folderName) {
            console.log('All files saved under folder:', folderName);
        }
        
        return res.redirect('/');
        
    } catch (error) {
        console.log('Error in fileController/upload', error);
        res.status(500).send('Internal server error');
    }
}

// EXPORTING FUNCTION To open file viewer page
module.exports.view = async function(req, res) {
    try {
        let fileRecord = await CSV.findOne({file: req.params.id});
        
        if (!fileRecord) {
            return res.status(404).send('File not found');
        }

        // Check if file is CSV for special CSV viewing
        if (fileRecord.mimeType === "text/csv" || fileRecord.fileName.toLowerCase().endsWith('.csv')) {
            // CSV file - use existing CSV parsing logic
            const results = [];
            const header = [];
            
            fs.createReadStream(fileRecord.filePath)
            .pipe(csvParser())
            .on('headers', (headers) => {
                headers.map((head) => {
                    header.push(head);
                });
            })
            .on('data', (data) => results.push(data))
            .on('end', () => {
                res.render("file_viewer", {
                    title: "File Viewer",
                    fileName: fileRecord.fileName,
                    head: header,
                    data: results,
                    length: results.length,
                    fileType: 'csv'
                });
            })
            .on('error', (error) => {
                console.log('Error reading CSV file:', error);
                res.status(500).send('Error reading CSV file');
            });
        } else {
            // Non-CSV file - show file info or provide download link
            res.render("file_viewer", {
                title: "File Viewer",
                fileName: fileRecord.fileName,
                filePath: fileRecord.filePath,
                fileSize: fileRecord.fileSize,
                mimeType: fileRecord.mimeType,
                fileType: 'other',
                downloadUrl: `/download/${req.params.id}` // You'll need to create this route
            });
        }

    } catch (error) {
        console.log('Error in fileController/view', error);
        res.status(500).send('Internal server error');
    }
}

// EXPORTING FUNCTION To delete the file
module.exports.delete = async function(req, res) {
    try {
        let isFile = await CSV.findOne({file: req.params.id});

        if(isFile){
            // Delete physical file from filesystem
            if (fs.existsSync(isFile.filePath)) {
                fs.unlinkSync(isFile.filePath);
            }
            
            // Delete record from database
            await CSV.deleteOne({file: req.params.id});            
            return res.redirect("/");
        } else {
            console.log("File not found");
            return res.redirect("/");
        }
    } catch (error) {
        console.log('Error in fileController/delete', error);
        return res.redirect("/");
    }
}

// OPTIONAL: Add download function for non-CSV files
module.exports.download = async function(req, res) {
    try {
        let fileRecord = await CSV.findOne({file: req.params.id});
        
        if (!fileRecord) {
            return res.status(404).send('File not found');
        }

        if (!fs.existsSync(fileRecord.filePath)) {
            return res.status(404).send('Physical file not found');
        }

        // Set appropriate headers for download
        res.setHeader('Content-Disposition', `attachment; filename="${fileRecord.fileName}"`);
        res.setHeader('Content-Type', fileRecord.mimeType || 'application/octet-stream');
        
        // Stream the file
        const fileStream = fs.createReadStream(fileRecord.filePath);
        fileStream.pipe(res);
        
    } catch (error) {
        console.log('Error in fileController/download', error);
        res.status(500).send('Internal server error');
    }
}

// NEW: Delete entire folder function
module.exports.deleteFolder = async function(req, res) {
    try {
        const uploadId = req.params.uploadId;
        
        // Find all files with this uploadId (including the folder entry)
        let folderFiles = await CSV.find({uploadId: uploadId});
        
        if (folderFiles.length > 0) {
            // Delete all physical files
            for (let file of folderFiles) {
                if (!file.isFolder && fs.existsSync(file.filePath)) {
                    fs.unlinkSync(file.filePath);
                }
            }
            
            // Delete all database records
            await CSV.deleteMany({uploadId: uploadId});
            console.log(`Deleted folder with ${folderFiles.length} files`);
        }
        
        return res.redirect("/");
    } catch (error) {
        console.log('Error in fileController/deleteFolder', error);
        return res.redirect("/");
    }
}