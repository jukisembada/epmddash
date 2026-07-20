const Jimp = require('jimp');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

async function createTeamsApp() {
    try {
        const outDir = path.join(__dirname, 'TeamsAppPackage');
        if (!fs.existsSync(outDir)) {
            fs.mkdirSync(outDir);
        }
        
        // Copy manifest
        fs.copyFileSync(
            path.join(__dirname, 'teams_manifest.json'), 
            path.join(outDir, 'manifest.json')
        );

        // Read original logo
        const logoPath = path.join(__dirname, 'assets', 'logo', 'antam-logo.png');
        const image = await Jimp.read(logoPath);

        // Resize for color.png (192x192) - add padding to maintain aspect ratio
        const colorImg = image.clone();
        colorImg.contain(192, 192).write(path.join(outDir, 'color.png'));

        // Resize for outline.png (32x32)
        const outlineImg = image.clone();
        outlineImg.contain(32, 32).greyscale().write(path.join(outDir, 'outline.png'));
        
        console.log("Images generated successfully.");
    } catch (err) {
        console.error("Error generating icons:", err);
    }
}

createTeamsApp();
