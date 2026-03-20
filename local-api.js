const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = 4000;
const WIKI_DIR = 'C:\\Pfad\\Zu\\Deinem\\Wiki'; // Passe diesen Pfad zu deinem SilverBullet-Ordner an

app.use(cors());

// Hilfsfunktion: Rekursiv alle .md Dateien finden
function getMarkdownFiles(dir, fileList = [], baseDir = WIKI_DIR) {
    const files = fs.readdirSync(dir);

    for (const file of files) {
        // Ignoriere Systemordner und temporäre Dateien
        if (file.startsWith('.') || file.startsWith('_') || file.endsWith('.tmp')) {
            continue;
        }

        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);

        if (stat.isDirectory()) {
            getMarkdownFiles(filePath, fileList, baseDir);
        } else if (file.endsWith('.md')) {
            // Relativen Pfad für SilverBullet Format erstellen (z.B. "Notizen/Idee")
            let relativePath = path.relative(baseDir, filePath);
            relativePath = relativePath.replace(/\\/g, '/').replace(/\.md$/, '');
            
            fileList.push({
                name: relativePath,
                lastModified: stat.mtimeMs,
                size: stat.size,
                contentType: 'text/markdown'
            });
        }
    }
    return fileList;
}

// Endpoint: List of all pages
app.get('/api/pages', (req, res) => {
    try {
        const pages = getMarkdownFiles(WIKI_DIR);
        res.json(pages);
    } catch (error) {
        console.error('Error reading directory:', error);
        res.status(500).json({ error: 'Could not create file list' });
    }
});

// Endpoint: Content of a specific page
app.get('/api/pages/:pageName(*)', (req, res) => {
    try {
        const pageName = req.params.pageName;
        const filePath = path.join(WIKI_DIR, `${pageName}.md`);
        
        if (fs.existsSync(filePath)) {
            const content = fs.readFileSync(filePath, 'utf8');
            res.send(content);
        } else {
            res.status(404).send('Page not found');
        }
    } catch (error) {
        console.error('Error reading file:', error);
        res.status(500).send('Internal server error');
    }
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Local API Proxy running at http://localhost:${PORT}`);
    console.log(`Accessing local wiki: ${WIKI_DIR}`);
});
