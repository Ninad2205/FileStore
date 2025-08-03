// IMPORTING PACKAGE/MODELS
const File = require("../models/csv");

// EXPORTING FUNCTION To open home page 
module.exports.home = async function(req, res) {
    try {
        // Get all files and folders, sorted by most recent first
        let allFiles = await File.find({}).sort({ createdAt: -1 });
        
        // Separate folders and files
        const folders = allFiles.filter(file => file.isFolder === true);
        const filesWithFolders = allFiles.filter(file => file.folderName && file.isFolder !== true);
        const individualFiles = allFiles.filter(file => !file.folderName && file.isFolder !== true);
        
        // Group files by folder
        const groupedFiles = {};
        filesWithFolders.forEach(file => {
            if (file.folderName) {
                if (!groupedFiles[file.folderName]) {
                    groupedFiles[file.folderName] = [];
                }
                groupedFiles[file.folderName].push(file);
            }
        });

        console.log('Total files found:', allFiles.length);
        console.log('Folders found:', folders.length);
        console.log('Individual files found:', individualFiles.length);
        console.log('Files in folders found:', filesWithFolders.length);
        console.log('Grouped folders:', Object.keys(groupedFiles));
        
        // Debug: Log each folder and its files
        folders.forEach(folder => {
            console.log(`Folder "${folder.fileName}" has ${groupedFiles[folder.fileName] ? groupedFiles[folder.fileName].length : 0} files`);
        });
        
        return res.render('home', {
            folders: folders,
            individualFiles: individualFiles,
            groupedFiles: groupedFiles,
            files: allFiles, // Keep for backward compatibility
            title: "Home"
        });
    } catch (error) {
        console.log('Error in homeController/home', error);
        // Return empty arrays instead of undefined if there's an error
        return res.render('home', {
            folders: [],
            individualFiles: [],
            groupedFiles: {},
            files: [],
            title: "Home"
        });
    }
}