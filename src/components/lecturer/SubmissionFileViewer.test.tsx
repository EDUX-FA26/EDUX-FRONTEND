import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('../../services/submission.service', () => ({
  default: {
    getSubmissionFileContent: vi.fn(),
  },
}));

vi.mock('../../services/mockSubmissionService', () => ({
  parseZipFileToTree: vi.fn(),
}));

import SubmissionFileViewer, {
  buildFileTree,
  getDefaultExpandedFolderPaths,
} from './SubmissionFileViewer';
import type { SubmissionFile, ZipTreeNode } from '../../types/submission';

describe('SubmissionFileViewer — GitHub-style ZIP File Tree', () => {
  it('buildFileTree builds nested folders from flat paths, ignores __MACOSX/.DS_Store, and sorts folders before files', () => {
    const flatNodes: ZipTreeNode[] = [
      { id: '1', name: 'server.js', path: 'john_carRental/server.js', type: 'file', extension: 'js', content: 'console.log("server");' },
      { id: '2', name: 'bookingController.js', path: 'john_carRental/controllers/bookingController.js', type: 'file', extension: 'js', content: 'export const book = () => {};' },
      { id: '3', name: 'README.md', path: 'john_carRental/README.md', type: 'file', extension: 'md', content: '# Car Rental' },
      { id: '4', name: 'package.json', path: 'john_carRental/package.json', type: 'file', extension: 'json', content: '{}' },
      { id: '5', name: 'Car.js', path: 'john_carRental/models/Car.js', type: 'file', extension: 'js', content: 'class Car {}' },
      { id: '6', name: '.DS_Store', path: 'john_carRental/.DS_Store', type: 'file' },
      { id: '7', name: '._bookingController.js', path: '__MACOSX/john_carRental/controllers/._bookingController.js', type: 'file' },
    ];

    const tree = buildFileTree(flatNodes);
    expect(tree).toHaveLength(1);
    const root = tree[0];
    expect(root.name).toBe('john_carRental');
    expect(root.type).toBe('folder');

    const childNames = root.children!.map((c) => `${c.type}:${c.name}`);
    // Folders first (controllers, models), then files sorted alphabetically (package.json, README.md, server.js)
    expect(childNames).toEqual([
      'folder:controllers',
      'folder:models',
      'file:package.json',
      'file:README.md',
      'file:server.js',
    ]);

    const controllers = root.children![0];
    expect(controllers.children!.map((c) => c.name)).toEqual(['bookingController.js']);
  });

  it('getDefaultExpandedFolderPaths opens root folders and ancestor folders of selectedFile', () => {
    const tree = buildFileTree([
      { id: '1', name: 'bookingController.js', path: 'john_carRental/controllers/bookingController.js', type: 'file', extension: 'js' },
      { id: '2', name: 'Car.js', path: 'john_carRental/models/Car.js', type: 'file', extension: 'js' },
    ]);

    const selected = tree[0].children![0].children![0]; // john_carRental/controllers/bookingController.js
    const expanded = getDefaultExpandedFolderPaths(tree, selected);

    expect(expanded.has('john_carRental')).toBe(true);
    expect(expanded.has('john_carRental/controllers')).toBe(true);
    expect(expanded.has('john_carRental/models')).toBe(false);
  });

  it('renders hierarchical ZIP tree with Filter files... input and selected file content', () => {
    const zipFile: SubmissionFile = {
      name: 'john_carRental.zip',
      url: 'https://example.com/john_carRental.zip',
      size: 4096,
      mimeType: 'application/zip',
      fileType: 'zip',
      extractedTree: [
        { id: '1', name: 'bookingController.js', path: 'john_carRental/controllers/bookingController.js', type: 'file', extension: 'js', content: 'const rental = true;' },
        { id: '2', name: 'README.md', path: 'john_carRental/README.md', type: 'file', extension: 'md', content: '# README' },
        { id: '3', name: 'package.json', path: 'john_carRental/package.json', type: 'file', extension: 'json', content: '{}' },
        { id: '4', name: 'server.js', path: 'john_carRental/server.js', type: 'file', extension: 'js', content: 'app.listen(3000);' },
      ],
    };

    const html = renderToStaticMarkup(<SubmissionFileViewer file={zipFile} />);

    expect(html).toContain('Filter files...');
    expect(html).toContain('john_carRental');
    expect(html).toContain('controllers');
    expect(html).toContain('bookingController.js');
    expect(html).toContain('package.json');
    expect(html).toContain('README.md');
    expect(html).toContain('server.js');
    expect(html).toContain('border-l border-slate-200');
  });
});
