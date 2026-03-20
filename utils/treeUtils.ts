export interface TreeNode {
  name: string;
  fullName: string;
  type: 'file' | 'folder';
  children: TreeNode[];
}

export function buildPageTree(pageNames: string[]): TreeNode[] {
  const root: TreeNode[] = [];

  pageNames.forEach((fullName) => {
    const parts = fullName.split('/');
    let currentLevel = root;

    parts.forEach((part, index) => {
      const isLast = index === parts.length - 1;
      let existing = currentLevel.find((node) => node.name === part);

      if (!existing) {
        existing = {
          name: part,
          fullName: parts.slice(0, index + 1).join('/'),
          type: isLast ? 'file' : 'folder',
          children: [],
        };
        currentLevel.push(existing);
      }
      currentLevel = existing.children;
    });
  });

  // Sort: Ordner zuerst, dann alphabetisch
  const sortNodes = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => {
      if (a.type !== b.type) {
        return a.type === 'folder' ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });
    nodes.forEach((node) => sortNodes(node.children));
  };

  sortNodes(root);
  return root;
}
