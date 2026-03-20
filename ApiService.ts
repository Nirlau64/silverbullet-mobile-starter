import axios from 'axios';
import * as FileSystem from 'expo-file-system/legacy';
import { DatabaseService } from './utils/DatabaseService';
import AppConfig from './utils/AppConfig';

const BASE_URL = AppConfig.WIKI_URL;

// Dynamic header creation based on AppConfig
const getHeaders = () => {
  const headers: Record<string, string> = {
    'X-Sync-Mode': AppConfig.SYNC_MODE,
    'Accept': 'application/json',
    'User-Agent': 'SilverBullet-Mobile/1.0',
  };

  if (AppConfig.AUTH_TOKEN) {
    headers['Authorization'] = `Bearer ${AppConfig.AUTH_TOKEN}`;
  }

  if (AppConfig.CLOUDFLARE_ACCESS.CLIENT_ID && AppConfig.CLOUDFLARE_ACCESS.CLIENT_SECRET) {
    headers['CF-Access-Client-Id'] = AppConfig.CLOUDFLARE_ACCESS.CLIENT_ID;
    headers['CF-Access-Client-Secret'] = AppConfig.CLOUDFLARE_ACCESS.CLIENT_SECRET;
  }

  return headers;
};

const HEADERS = getHeaders();

export interface PageMeta {
  name: string;
  lastModified: number;
  size: number;
}

export const ApiService = {
  /**
   * Fetches the list of all files from the wiki via /.fs/
   */
  async getPages(): Promise<PageMeta[]> {
    try {
      console.log('Starting API fetch from /.fs/ ...');
      const response = await axios.get(`${BASE_URL}/.fs/`, {
        headers: { ...HEADERS },
        timeout: 5000,
      });
      
      if (Array.isArray(response.data)) {
        const pages = response.data
          .filter((f: any) => f.name.endsWith('.md'))
          .map((f: any) => ({
            name: f.name.replace(/\.md$/, ''),
            lastModified: f.lastModified,
            size: f.size,
          }));
        
        // Save to cache
        for (const page of pages) {
          await DatabaseService.savePageMeta(page.name, page.lastModified, page.size);
        }
        
        return pages;
      }
      throw new Error('Response is not an array');
    } catch (error: any) {
      console.warn('Network error in getPages, using cache:', error.message);
      const cached = await DatabaseService.getAllPages();
      if (cached.length > 0) return cached;
      throw error;
    }
  },

  /**
   * Downloads all page contents and saves them to the SQLite database.
   */
  async syncAllPagesForOffline(onProgress: (current: number, total: number) => void): Promise<void> {
    try {
      const pages = await this.getPages();
      let current = 0;
      for (const page of pages) {
        try {
          const response = await axios.get(`${BASE_URL}/.fs/${page.name}.md`, {
            headers: { ...HEADERS },
            responseType: 'text',
            timeout: 5000,
          });
          await DatabaseService.savePage({
            name: page.name,
            content: response.data,
            lastModified: page.lastModified,
            size: page.size
          });
        } catch (err) {
          console.warn(`Error caching ${page.name}:`, err);
        }
        current++;
        onProgress(current, pages.length);
      }
    } catch (error) {
      console.error('Error fetching page list for offline sync:', error);
      throw error;
    }
  },

  /**
   * Fetches the content of a specific page via /.fs/
   */
  async getPageContent(pageName: string): Promise<{ content: string, isCache: boolean }> {
    try {
      console.log(`Loading ${pageName} from API...`);
      const response = await axios.get(`${BASE_URL}/.fs/${pageName}.md`, {
        headers: { ...HEADERS },
        responseType: 'text',
        timeout: 5000,
      });
      
      const content = response.data;
      
      DatabaseService.savePage({
        name: pageName,
        content: content,
        lastModified: Date.now(),
        size: content.length
      }).catch(err => console.error("Error caching", pageName, err));

      return { content, isCache: false };
    } catch (error: any) {
      console.warn(`Network error for ${pageName}, checking cache:`, error.message);
      const cached = await DatabaseService.getPage(pageName);
      if (cached && cached.content) {
        return { content: cached.content, isCache: true };
      }
      throw error;
    }
  },

  /**
   * Searches pages for a term via shell or server scan
   */
  async searchPages(query: string): Promise<PageMeta[]> {
    if (!query || query.length < 2) return [];
    
    const allPages = await this.getPages();
    const lowerQuery = query.toLowerCase();
    const nameMatches = allPages.filter(p => p.name.toLowerCase().includes(lowerQuery));

    // 1. Silversearch (if installed)
    try {
      const results = await this.evalLua(`return silversearch and silversearch.search([[${query}]]) or nil`);
      if (Array.isArray(results) && results.length > 0) {
        const silverMatches: PageMeta[] = [];
        results.forEach((res: any) => {
          const cleanName = res.path.replace(/\.md$/, '');
          const meta = allPages.find(p => p.name === cleanName);
          if (meta && !nameMatches.find(n => n.name === meta.name)) {
            silverMatches.push(meta);
          }
        });
        if (silverMatches.length > 0) return [...nameMatches, ...silverMatches];
      }
    } catch (e) { /* ignore */ }

    // 2. Full text search via shell
    try {
      let shellRes = await axios.post(`${BASE_URL}/.shell`, {
        cmd: 'grep',
        args: ['-ril', query, '.'],
      }, { headers: { ...HEADERS } }).catch(() => null);

      if (!shellRes || shellRes.data.code !== 0) {
        shellRes = await axios.post(`${BASE_URL}/.shell`, {
          cmd: 'findstr',
          args: ['/m', '/i', '/s', `/c:${query}`, '*.md'],
        }, { headers: { ...HEADERS } }).catch(() => null);
      }

      if (shellRes && shellRes.data.code === 0 && shellRes.data.stdout) {
        const fileLines = shellRes.data.stdout.split(/\r?\n/);
        const shellMatches: PageMeta[] = [];
        
        fileLines.forEach((line: string) => {
          let cleanLine = line.trim().replace(/^\.\//, '');
          if (cleanLine && cleanLine.endsWith('.md')) {
            const pageName = cleanLine.replace(/\.md$/, '').replace(/\\/g, '/');
            if (!nameMatches.find(p => p.name === pageName)) {
              const meta = allPages.find(p => p.name === pageName);
              shellMatches.push(meta || { name: pageName, lastModified: 0, size: 0 });
            }
          }
        });
        if (shellMatches.length > 0) return [...nameMatches, ...shellMatches];
      }
    } catch (error) { /* ignore */ }

    // 3. Fallback: Manual scan in Lua
    const grepScript = `
      local queryStr = [[${query}]]:lower()
      local results = {}
      local pages = space.listPages()
      for _, p in ipairs(pages) do
        local content = space.readPage(p.name)
        if content:lower():find(queryStr, 1, true) then
          table.insert(results, {name = p.name, lastModified = p.lastModified, size = p.size})
        end
      end
      return results
    `;

    try {
      const results = await this.evalLuaScript(grepScript);
      if (Array.isArray(results)) {
        const luaMatches = results.filter(r => !nameMatches.find(n => n.name === r.name));
        return [...nameMatches, ...luaMatches];
      }
    } catch (error) {
      console.error('Final Lua scan failed:', error);
    }

    return nameMatches;
  },

  /**
   * Evaluates a Lua expression on the server
   */
  async evalLua(expression: string): Promise<any> {
    try {
      const response = await axios.post(`${BASE_URL}/.runtime/lua`, expression, {
        headers: { 
          ...HEADERS,
          'Content-Type': 'text/plain',
        },
      });
      return response.data.result;
    } catch (error: any) {
      console.error('Lua Eval Error:', error.response?.data || error.message);
      throw error;
    }
  },

  /**
   * Evaluates a complete Lua script on the server
   */
  async evalLuaScript(script: string): Promise<any> {
    try {
      const response = await axios.post(`${BASE_URL}/.runtime/lua_script`, script, {
        headers: { 
          ...HEADERS,
          'Content-Type': 'text/plain',
        },
      });
      return response.data.result;
    } catch (error: any) {
      console.error('Lua Script Error:', error.response?.data || error.message);
      throw error;
    }
  },

  /**
   * Triggers a Git Sync on the server
   */
  async syncGit(): Promise<{ code: number; stdout: string; stderr: string }> {
    try {
      const response = await axios.post(`${BASE_URL}/.shell`, {
        cmd: 'git',
        args: ['pull'],
      }, {
        headers: { ...HEADERS },
      });
      
      if (response.data.code === 0) {
        await axios.post(`${BASE_URL}/.shell`, {
          cmd: 'git',
          args: ['push'],
        }, {
          headers: { ...HEADERS },
        });
      }

      return response.data;
    } catch (error: any) {
      console.error('Git Sync Error:', error.response?.data || error.message);
      throw error;
    }
  },

  /**
   * Uploads a file via PUT to /.fs/
   */
  async uploadFile(name: string, uri: string): Promise<string> {
    try {
      console.log(`Uploading file ${name} via FileSystem.uploadAsync (BINARY)...`);

      const safeName = name.replace(/\s+/g, '_');
      const uploadPath = `Uploads/${safeName}`;
      
      const ext = safeName.split('.').pop()?.toLowerCase() || 'jpeg';
      const contentType = ext === 'png' ? 'image/png' : 'image/jpeg';

      const response = await FileSystem.uploadAsync(
        `${BASE_URL}/.fs/${uploadPath}`,
        uri,
        {
          httpMethod: 'PUT',
          uploadType: 0,
          headers: { 
            ...HEADERS,
            'Content-Type': contentType 
          }
        }
      );

      if (response.status < 200 || response.status >= 300) {
        throw new Error(`Upload failed: ${response.status} ${response.body}`);
      }

      console.log('Upload successful:', uploadPath);
      return `/${uploadPath}`;
    } catch (error: any) {
      console.error('Error during file upload:', error.message);
      throw error;
    }
  },

  /**
   * Updates page content via PUT to /.fs/
   */
  async updatePage(name: string, content: string): Promise<void> {
    try {
      console.log(`Saving ${name} via API...`);
      await axios.put(`${BASE_URL}/.fs/${name}.md`, content, {
        headers: { 
          ...HEADERS,
          'Content-Type': 'text/plain',
        },
        timeout: 10000,
      });

      await DatabaseService.savePage({
        name: name,
        content: content,
        lastModified: Date.now(),
        size: content.length
      });
    } catch (error: any) {
      console.error('Error saving page:', error.response?.data || error.message);
      throw error;
    }
  }
};
