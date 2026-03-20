import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { StyleSheet, View, Text, Button, ActivityIndicator, FlatList, TouchableOpacity, Alert, TextInput, KeyboardAvoidingView, Platform, ScrollView, BackHandler, AppState, Modal } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
import * as Linking from 'expo-linking';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { ApiService, PageMeta } from './ApiService';
import { DatabaseService } from './utils/DatabaseService';
import { buildPageTree, TreeNode } from './utils/treeUtils';
import TreeView from './components/TreeView';
import MarkdownView from './components/MarkdownView';
import SearchBar from './components/SearchBar';
import LockScreen from './components/LockScreen';
import OverflowMenu, { MenuItem } from './components/OverflowMenu';
import { useTheme } from './utils/Theme';
import AppConfig from './utils/AppConfig';

export default function App() {
  const { colors, isDark } = useTheme();
  const [isAuthenticated, setIsAuthenticated] = useState(!AppConfig.USE_BIOMETRICS);
  const appState = useRef(AppState.currentState);
  const [treeData, setTreeData] = useState<TreeNode[]>([]);
  const [fullPageList, setFullPageList] = useState<PageMeta[]>([]);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isServerSearching, setIsServerSearching] = useState(false);
  const [selectedPageContent, setSelectedPageContent] = useState<string | null>(null);
  const [selectedPageName, setSelectedPageName] = useState<string | null>(null);
  const [navigationHistory, setNavigationHistory] = useState<string[]>([]);
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedContent, setEditedContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [offlineSyncProgress, setOfflineSyncProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isNewPageModalVisible, setIsNewPageModalVisible] = useState(false);
  const [newPagePath, setNewPagePath] = useState('');
  
  // Menu State
  const [menuVisible, setMenuVisible] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState({ x: 0, y: 0 });
  const menuButtonRef = useRef<View>(null);

  const loadPages = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const pages = await ApiService.getPages();
      setFullPageList(pages);
      const tree = buildPageTree(pages.map((p) => p.name));
      setTreeData(tree);
    } catch (err) {
      console.error('Error loading pages:', err);
      setError('Could not connect to the wiki.');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleFileUpload = useCallback(async (source: 'camera' | 'gallery' | 'document') => {
    try {
      let result;
      if (source === 'camera') {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission required', 'Camera access was denied.');
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          quality: 0.8,
          allowsEditing: true,
        });
      } else if (source === 'gallery') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission required', 'Gallery access was denied.');
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          quality: 0.8,
          allowsEditing: true,
        });
      } else {
        result = await DocumentPicker.getDocumentAsync({
          type: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
          copyToCacheDirectory: true,
        });
      }

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setSaving(true);
        const asset = result.assets[0];
        
        let fileName = (asset as any).name || `file_${Date.now()}`;
        if (source === 'camera' || source === 'gallery') {
          fileName = `img_${Date.now()}.jpg`;
        }
        
        const uploadedPath = await ApiService.uploadFile(fileName, asset.uri);
        
        const now = new Date();
        const dateStr = now.toISOString().split('T')[0];
        const pageName = `Inbox/${dateStr}/${source}_${Date.now()}`;
        
        let content = `# Upload: ${fileName}\n\nDate: ${now.toLocaleString()}\n\n`;
        if (source === 'camera' || source === 'gallery') {
          content += `![Image](${uploadedPath})`;
        } else {
          content += `[Download file](${uploadedPath})`;
        }
        
        await ApiService.updatePage(pageName, content);
        
        Alert.alert('Success', 'File uploaded and linked in Inbox.');
        loadPages();
      }
    } catch (err) {
      console.error('File Upload Error:', err);
      Alert.alert('Error', 'File upload failed.');
    } finally {
      setSaving(false);
    }
  }, [loadPages]);

  const handleCameraPress = useCallback(() => {
    Alert.alert(
      'Select Media',
      'Would you like to take a photo, choose an image from gallery, or upload a file (PDF)?',
      [
        { text: '📷 Camera', onPress: () => handleFileUpload('camera') },
        { text: '🖼️ Gallery', onPress: () => handleFileUpload('gallery') },
        { text: '📄 Upload File', onPress: () => handleFileUpload('document') },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  }, [handleFileUpload]);

  const handleOfflineSync = useCallback(async () => {
    setOfflineSyncProgress("Starting...");
    try {
      await ApiService.syncAllPagesForOffline((current, total) => {
        setOfflineSyncProgress(`Loading ${current}/${total}`);
      });
      Alert.alert('Offline Sync', 'All pages were successfully saved for offline use.');
    } catch (err) {
      Alert.alert('Error', 'Offline sync could not be completed.');
    } finally {
      setOfflineSyncProgress(null);
    }
  }, []);

  const handleGitSync = useCallback(async () => {
    setSyncing(true);
    try {
      const result = await ApiService.syncGit();
      if (result.code === 0) {
        Alert.alert('Success', 'Wiki successfully synced with Git.');
        loadPages();
      } else {
        Alert.alert('Git Error', result.stderr || 'Unknown error during sync');
      }
    } catch (err) {
      Alert.alert('Error', 'Could not execute Git sync.');
    } finally {
      setSyncing(false);
    }
  }, [loadPages]);

  const handleShare = useCallback(async () => {
    if (!selectedPageContent || !selectedPageName) return;
    setSaving(true);
    try {
      const html = `
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
              body { font-family: sans-serif; padding: 30px; line-height: 1.6; color: #333; }
              h1 { color: #000; border-bottom: 2px solid #eee; padding-bottom: 10px; }
              h2 { color: #444; margin-top: 20px; }
              code { background: #f4f4f4; padding: 2px 4px; border-radius: 4px; font-family: monospace; }
              pre { background: #f8f8f8; padding: 15px; border-radius: 8px; border: 1px solid #eee; white-space: pre-wrap; font-family: monospace; }
              li { margin-bottom: 5px; }
            </style>
          </head>
          <body>
            <h1>${selectedPageName}</h1>
            <div id="content">
              ${selectedPageContent
                .replace(/^# (.*$)/gm, '<h1>$1</h1>')
                .replace(/^## (.*$)/gm, '<h2>$1</h2>')
                .replace(/^### (.*$)/gm, '<h3>$1</h3>')
                .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                .replace(/\*(.*?)\*/g, '<em>$1</em>')
                .replace(/^\- (.*$)/gm, '<li>$1</li>')
                .replace(/```([\s\S]*?)```/g, '<pre>$1</pre>')
                .replace(/`(.*?)`/g, '<code>$1</code>')
                .replace(/\n/g, '<br/>')}
            </div>
          </body>
        </html>
      `;
      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf', dialogTitle: `Share ${selectedPageName}` });
    } catch (err) {
      console.error('Share error:', err);
      Alert.alert('Error', 'Export failed.');
    } finally {
      setSaving(false);
    }
  }, [selectedPageContent, selectedPageName]);

  const toggleMenu = useCallback(() => {
    if (menuButtonRef.current) {
      menuButtonRef.current.measure((x, y, width, height, pageX, pageY) => {
        setMenuAnchor({ x: pageX, y: pageY + height });
        setMenuVisible(!menuVisible);
      });
    }
  }, [menuVisible]);

  const menuItems = useMemo(() => {
    const items: MenuItem[] = [];
    items.push({ label: 'Git Sync', icon: '🔄', onPress: handleGitSync });
    items.push({ label: 'Offline Sync (All)', icon: '📥', onPress: handleOfflineSync });
    items.push({ label: 'Upload Photo/File', icon: '📷', onPress: handleCameraPress });
    if (selectedPageContent) {
      items.push({ label: 'PDF Export & Share', icon: '📤', onPress: handleShare });
    }
    return items;
  }, [selectedPageContent, handleGitSync, handleOfflineSync, handleCameraPress, handleShare]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (
        AppConfig.USE_BIOMETRICS &&
        appState.current.match(/inactive|background/) &&
        nextAppState === 'active'
      ) {
        setIsAuthenticated(false);
      }
      appState.current = nextAppState;
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      loadPages();
      const handleDeepLink = (event: { url: string }) => {
        const { path, queryParams } = Linking.parse(event.url);
        if (path === 'share' && queryParams) processShare(queryParams);
      };
      const subscription = Linking.addEventListener('url', handleDeepLink);
      Linking.getInitialURL().then(url => {
        if (url) {
          const { path, queryParams } = Linking.parse(url);
          if (path === 'share' && queryParams) processShare(queryParams);
        }
      });
      return () => subscription.remove();
    }
  }, [isAuthenticated, loadPages]);

  const processShare = async (params: any) => {
    const text = params.text || params.url;
    if (!text) return;

    Alert.alert(
      'Share Content',
      'Do you want to save this content to your SilverBullet Inbox?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Save', onPress: async () => {
          setSaving(true);
          try {
            const now = new Date();
            const dateStr = now.toISOString().split('T')[0];
            const pageName = `Inbox/${dateStr}/shared_${now.getTime()}`;
            const content = `# Shared Content\n\nDate: ${now.toLocaleString()}\n\n${text}`;
            await ApiService.updatePage(pageName, content);
            Alert.alert('Success', 'Content saved to Inbox.');
            loadPages();
          } catch (err) {
            Alert.alert('Error', 'Could not save shared content.');
          } finally {
            setSaving(false);
          }
        }}
      ]
    );
  };

  useEffect(() => {
    const backAction = () => {
      if (selectedPageName) { handleBack(); return true; }
      if (isSearching) { handleClearSearch(); return true; }
      return false;
    };
    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
    return () => backHandler.remove();
  }, [selectedPageName, isSearching, isEditing]);

  const handleSearch = async (query: string) => {
    if (query.trim() === '') { setIsSearching(false); setSearchResults([]); return; }
    setIsSearching(true);
    setIsServerSearching(true);
    try {
      const localResults = await DatabaseService.searchCachedPages(query);
      const localWithMeta = localResults.map(r => ({ ...r, source: 'local' as const }));
      setSearchResults(localWithMeta);
      const serverResults = await ApiService.searchPages(query);
      const serverWithMeta = serverResults.map(r => ({ ...r, source: 'server' as const }));
      setSearchResults(prev => {
        const combined: any[] = [...serverWithMeta];
        prev.forEach(localItem => {
          if (!combined.find(s => s.name === localItem.name)) combined.push(localItem);
        });
        return combined.sort((a, b) => a.name.localeCompare(b.name));
      });
    } catch (err) { console.error('Search failed:', err); } finally { setIsServerSearching(false); }
  };

  const handleClearSearch = () => { setIsSearching(false); setSearchResults([]); };

  const handleCreatePage = async () => {
    if (!newPagePath.trim()) { Alert.alert('Error', 'Page name cannot be empty.'); return; }
    if (/[<>:"\\|?*]/.test(newPagePath)) { Alert.alert('Error', 'Invalid characters in path.'); return; }
    setSaving(true);
    try {
      const pageName = newPagePath.trim();
      const initialContent = `# ${pageName.split('/').pop()}\n\nCreated on: ${new Date().toLocaleString()}`;
      await ApiService.updatePage(pageName, initialContent);
      setIsNewPageModalVisible(false);
      setNewPagePath('');
      await loadPages();
      setSelectedPageName(pageName);
      setSelectedPageContent(initialContent);
      setEditedContent(initialContent);
      setIsEditing(true);
      setIsOfflineMode(false);
    } catch (err) { Alert.alert('Error', 'Could not create page.'); } finally { setSaving(false); }
  };

  const handlePageSelect = async (pageName: string, addToHistory: boolean = true) => {
    setLoading(true);
    if (addToHistory && selectedPageName && selectedPageName !== pageName) {
      setNavigationHistory(prev => [...prev, selectedPageName]);
    }
    setSelectedPageName(pageName);
    setIsOfflineMode(false);
    setIsEditing(false);
    try {
      const { content, isCache } = await ApiService.getPageContent(pageName);
      setSelectedPageContent(content);
      setIsOfflineMode(isCache);
    } catch (err) { setError(`Error loading page ${pageName}`); } finally { setLoading(false); }
  };

  const handleBack = () => {
    if (isEditing) {
      Alert.alert('Discard changes?', 'You have unsaved changes.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => { setIsEditing(false); performBackNavigation(); }},
      ]);
      return;
    }
    performBackNavigation();
  };

  const performBackNavigation = () => {
    if (navigationHistory.length > 0) {
      const prevPage = navigationHistory[navigationHistory.length - 1];
      setNavigationHistory(prev => prev.slice(0, -1));
      handlePageSelect(prevPage, false);
    } else { performGoHome(); }
  };

  const handleGoHome = () => {
    if (isEditing) {
      Alert.alert('Discard changes?', 'You have unsaved changes.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => performGoHome() },
      ]);
      return;
    }
    performGoHome();
  };

  const performGoHome = () => {
    setSelectedPageContent(null);
    setSelectedPageName(null);
    setNavigationHistory([]);
    setIsOfflineMode(false);
    setIsEditing(false);
    setIsSearching(false);
    setSearchResults([]);
    setError(null);
  };

  const handleEdit = () => { setEditedContent(selectedPageContent || ''); setIsEditing(true); };

  const handleSave = async () => {
    if (!selectedPageName) return;
    setSaving(true);
    try {
      await ApiService.updatePage(selectedPageName, editedContent);
      setSelectedPageContent(editedContent);
      setIsEditing(false);
      Alert.alert('Success', 'Page saved successfully.');
    } catch (err) { Alert.alert('Error', 'Could not save page.'); } finally { setSaving(false); }
  };

  const handleCancelEdit = () => setIsEditing(false);

  const renderSearchItem = ({ item }: { item: PageMeta & { source?: 'local' | 'server' } }) => (
    <TouchableOpacity 
      style={[styles.searchItem, { borderBottomColor: colors.borderSecondary, backgroundColor: colors.surface }, styles.cardShadow]} 
      onPress={() => handlePageSelect(item.name)}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={[styles.searchItemText, { color: colors.primary, fontWeight: 'bold', flex: 1 }]}>{item.name}</Text>
        {item.source && (
          <View style={[styles.sourceBadge, { backgroundColor: item.source === 'local' ? colors.secondary : colors.success + '44' }]}>
            <Text style={[styles.sourceBadgeText, { color: item.source === 'local' ? colors.primary : colors.success }]}>
              {item.source === 'local' ? 'Local' : 'Server'}
            </Text>
          </View>
        )}
      </View>
      <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 4 }}>
        Last modified: {item.lastModified > 0 ? new Date(item.lastModified).toLocaleDateString() : 'Unknown'}
      </Text>
    </TouchableOpacity>
  );

  const dynamicStyles = useMemo(() => ({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      paddingHorizontal: 20, paddingVertical: 15, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border,
      flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, paddingTop: 50,
      ...Platform.select({ android: { elevation: 4 }, ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 2 } })
    },
    headerTitle: { fontSize: 20, fontWeight: 'bold' as const, color: colors.text, flex: 1, marginRight: 10 },
    syncButton: { backgroundColor: isDark ? colors.secondary : '#e8f0fe', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 15, marginRight: 10 },
    syncButtonText: { color: isDark ? colors.text : colors.primary, fontWeight: '600' as const },
    offlineBadge: { backgroundColor: '#ff9800', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, marginLeft: 10 },
    offlineBadgeText: { color: '#fff', fontSize: 10, fontWeight: 'bold' as const },
    noResults: { padding: 20, textAlign: 'center' as const, color: colors.textSecondary },
    textInput: { flex: 1, padding: 20, fontSize: 18, color: colors.text, textAlignVertical: 'top' as const, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }
  }), [colors, isDark]);

  return (
    <SafeAreaProvider>
      {!isAuthenticated && AppConfig.USE_BIOMETRICS ? (
        <LockScreen onUnlock={() => setIsAuthenticated(true)} />
      ) : (
        <SafeAreaView style={dynamicStyles.container}>
          <StatusBar style={isDark ? "light" : "dark"} />
          <View style={dynamicStyles.header}>
            <TouchableOpacity onPress={handleGoHome} style={{ flex: 1, marginRight: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={dynamicStyles.headerTitle} numberOfLines={1} ellipsizeMode="tail">
                  {selectedPageName || AppConfig.APP_TITLE}
                </Text>
                {isOfflineMode && <View style={dynamicStyles.offlineBadge}><Text style={dynamicStyles.offlineBadgeText}>Offline Copy</Text></View>}
              </View>
            </TouchableOpacity>
            <View style={styles.headerButtons}>
              {isEditing ? (
                <>
                  <TouchableOpacity onPress={handleCancelEdit} style={{ marginRight: 15 }}><Text style={{ color: colors.textSecondary }}>Cancel</Text></TouchableOpacity>
                  <Button title="Save" onPress={handleSave} color={colors.primary} />
                </>
              ) : selectedPageContent ? (
                <>
                  <TouchableOpacity onPress={handleEdit} style={[dynamicStyles.syncButton, { backgroundColor: colors.primary, marginRight: 10 }]}><Text style={{ color: '#fff', fontWeight: '600' }}>Edit</Text></TouchableOpacity>
                  <Button title="Back" onPress={handleBack} color={colors.primary} />
                </>
              ) : error ? (
                <Button title="Back" onPress={handleBack} color={colors.primary} />
              ) : null}
              {offlineSyncProgress && <Text style={{ color: colors.primary, marginRight: 10, fontSize: 14, fontWeight: 'bold' }}>{offlineSyncProgress}</Text>}
              <TouchableOpacity ref={menuButtonRef} onPress={toggleMenu} style={[dynamicStyles.syncButton, { backgroundColor: isDark ? '#333' : '#eee', marginLeft: 10, width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginRight: 0 }]}>
                {syncing || saving || loading ? <ActivityIndicator size="small" color={colors.primary} /> : <Text style={{ fontSize: 24, color: colors.text }}>⋮</Text>}
              </TouchableOpacity>
            </View>
            <OverflowMenu visible={menuVisible} onClose={() => setMenuVisible(false)} items={menuItems} anchor={menuAnchor} />
          </View>

          {!selectedPageContent && !isSearching && <SearchBar onSearch={handleSearch} onClear={handleClearSearch} />}

          {loading ? (
            <View style={styles.centered}><ActivityIndicator size="large" color={colors.primary} /></View>
          ) : isEditing ? (
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
              <TextInput style={dynamicStyles.textInput} multiline autoFocus value={editedContent} onChangeText={setEditedContent} placeholder="Enter content here..." placeholderTextColor={colors.textSecondary} />
            </KeyboardAvoidingView>
          ) : selectedPageContent ? (
            <MarkdownView content={selectedPageContent} isOffline={isOfflineMode} onLinkPress={handlePageSelect} />
          ) : isSearching ? (
            <View style={{ flex: 1 }}>
              {isServerSearching && <View style={styles.serverSearchLoading}><ActivityIndicator size="small" color={colors.primary} /><Text style={{ color: colors.textSecondary, marginLeft: 10, fontSize: 12 }}>Server search in progress...</Text></View>}
              <FlatList data={searchResults} renderItem={renderSearchItem} keyExtractor={(item) => item.name} ListEmptyComponent={!isServerSearching ? <Text style={dynamicStyles.noResults}>No pages found.</Text> : null} contentContainerStyle={{ padding: 10 }} />
            </View>
          ) : (
            <>
              <TreeView nodes={treeData} onPageSelect={handlePageSelect} />
              <TouchableOpacity style={[styles.fab, { backgroundColor: colors.primary }]} onPress={() => setIsNewPageModalVisible(true)}><Text style={styles.fabText}>+</Text></TouchableOpacity>
            </>
          )}

          <Modal animationType="slide" transparent={true} visible={isNewPageModalVisible} onRequestClose={() => setIsNewPageModalVisible(false)}>
            <View style={styles.modalOverlay}>
              <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>New Wiki Page</Text>
                <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>Path and name (e.g. Projects/House):</Text>
                <TextInput style={[styles.modalInput, { borderColor: colors.border, color: colors.text }]} placeholder="Path/Page" placeholderTextColor={colors.textSecondary} value={newPagePath} onChangeText={setNewPagePath} autoFocus />
                <View style={styles.modalButtons}>
                  <TouchableOpacity style={[styles.modalButton, { backgroundColor: isDark ? '#444' : '#eee' }]} onPress={() => { setIsNewPageModalVisible(false); setNewPagePath(''); }}><Text style={[styles.modalButtonText, { color: colors.text }]}>Cancel</Text></TouchableOpacity>
                  <TouchableOpacity style={[styles.modalButton, { backgroundColor: colors.primary }]} onPress={handleCreatePage}><Text style={[styles.modalButtonText, { color: '#fff' }]}>Create</Text></TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        </SafeAreaView>
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  headerButtons: { flexDirection: 'row', alignItems: 'center' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  searchItem: { padding: 15, borderBottomWidth: 1, marginBottom: 10, borderRadius: 8, marginHorizontal: 10 },
  cardShadow: { ...Platform.select({ android: { elevation: 3 }, ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.2, shadowRadius: 1.41 } }) },
  searchItemText: { fontSize: 16 },
  sourceBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, marginLeft: 8 },
  sourceBadgeText: { fontSize: 10, fontWeight: 'bold' },
  serverSearchLoading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 8, marginHorizontal: 10, marginTop: 10, borderRadius: 8, elevation: 2 },
  fab: { position: 'absolute', bottom: 30, right: 30, width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', elevation: 5, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 3.84 },
  fabText: { fontSize: 32, color: '#fff', lineHeight: 36 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { width: '100%', maxWidth: 400, padding: 25, borderRadius: 15, elevation: 10 },
  modalTitle: { fontSize: 22, fontWeight: 'bold', marginBottom: 15 },
  modalLabel: { fontSize: 14, marginBottom: 8 },
  modalInput: { borderWidth: 1, borderRadius: 8, padding: 12, fontSize: 16, marginBottom: 20 },
  modalButtons: { flexDirection: 'row', justifyContent: 'flex-end' },
  modalButton: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8, marginLeft: 10 },
  modalButtonText: { fontSize: 16, fontWeight: '600' }
});
