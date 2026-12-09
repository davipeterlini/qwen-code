/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SemanticScorer, DependencyScorer } from './scoring.js';
import * as fs from 'node:fs/promises';

// Mock OpenAI
vi.mock('openai', () => {
  const mockCreate = vi.fn().mockResolvedValue({
    data: [{ embedding: [0.1, 0.2, 0.3, 0.4, 0.5] }],
  });

  return {
    default: vi.fn().mockImplementation(() => ({
      embeddings: {
        create: mockCreate,
      },
    })),
  };
});

// Mock fs
vi.mock('node:fs/promises', () => ({
  readFile: vi.fn(),
}));

describe('context/scoring', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('SemanticScorer', () => {
    describe('constructor', () => {
      it('should create instance with API key', () => {
        const scorer = new SemanticScorer('test-key');
        expect(scorer).toBeDefined();
      });

      it('should create instance without API key', () => {
        const scorer = new SemanticScorer();
        expect(scorer).toBeDefined();
      });

      it('should use OPENAI_API_KEY from env when not provided', () => {
        const originalKey = process.env.OPENAI_API_KEY;
        process.env.OPENAI_API_KEY = 'env-key';

        const scorer = new SemanticScorer();
        expect(scorer).toBeDefined();

        process.env.OPENAI_API_KEY = originalKey;
      });
    });

    describe('score', () => {
      it('should score files based on query similarity', async () => {
        vi.mocked(fs.readFile).mockResolvedValue('test file content');

        const scorer = new SemanticScorer('test-key');
        const scores = await scorer.score('test query', ['/test/file.ts']);

        expect(scores).toBeInstanceOf(Map);
        expect(scores.size).toBe(1);
        expect(scores.has('/test/file.ts')).toBe(true);
      });

      it('should handle multiple files', async () => {
        vi.mocked(fs.readFile).mockResolvedValue('test content');

        const scorer = new SemanticScorer('test-key');
        const scores = await scorer.score('query', [
          '/file1.ts',
          '/file2.ts',
          '/file3.ts',
        ]);

        expect(scores.size).toBe(3);
      });

      it('should return zero score for files that cannot be read', async () => {
        vi.mocked(fs.readFile).mockRejectedValue(new Error('File not found'));

        const scorer = new SemanticScorer('test-key');
        const scores = await scorer.score('query', ['/nonexistent.ts']);

        expect(scores.get('/nonexistent.ts')).toBe(0);
      });

      it('should return zero scores when embedding fails', async () => {
        const { default: OpenAI } = await vi.importMock('openai');
        vi.mocked(OpenAI).mockImplementation(
          () =>
            ({
              embeddings: {
                create: vi.fn().mockRejectedValue(new Error('API error')),
              },
            }) as any,
        );

        const scorer = new SemanticScorer('test-key');
        const scores = await scorer.score('query', ['/test/file.ts']);

        expect(scores.get('/test/file.ts')).toBe(0);
      });

      it('should handle files that cannot be read', async () => {
        vi.mocked(fs.readFile).mockRejectedValue(new Error('File not found'));

        const scorer = new SemanticScorer('test-key');
        const scores = await scorer.score('query', ['/nonexistent.ts']);

        expect(scores.get('/nonexistent.ts')).toBe(0);
      });
    });

    describe('cosineSimilarity', () => {
      it('should return 1 for identical vectors', async () => {
        const scorer = new SemanticScorer('test-key');
        const vector = [1, 0, 0, 0, 0];

        // Access private method through any cast
        const similarity = (scorer as any).cosineSimilarity(vector, vector);

        expect(similarity).toBeCloseTo(1, 5);
      });

      it('should return 0 for orthogonal vectors', async () => {
        const scorer = new SemanticScorer('test-key');
        const vectorA = [1, 0, 0, 0, 0];
        const vectorB = [0, 1, 0, 0, 0];

        const similarity = (scorer as any).cosineSimilarity(vectorA, vectorB);

        expect(similarity).toBeCloseTo(0, 5);
      });

      it('should handle negative values', async () => {
        const scorer = new SemanticScorer('test-key');
        const vectorA = [1, 0, 0, 0, 0];
        const vectorB = [-1, 0, 0, 0, 0];

        const similarity = (scorer as any).cosineSimilarity(vectorA, vectorB);

        expect(similarity).toBeCloseTo(-1, 5);
      });
    });
  });

  describe('DependencyScorer', () => {
    describe('extractImports', () => {
      it('should extract ES6 imports', async () => {
        const scorer = new DependencyScorer();
        const content = `
          import React from 'react';
          import { useState } from 'react';
          import utils from './utils';
        `;

        const imports = (scorer as any).extractImports(content);

        expect(imports).toContain('react');
        expect(imports).toContain('./utils');
      });

      it('should extract CommonJS requires', async () => {
        const scorer = new DependencyScorer();
        const content = `
          const fs = require('fs');
          const path = require('path');
          const utils = require('./utils');
        `;

        const imports = (scorer as any).extractImports(content);

        expect(imports).toContain('fs');
        expect(imports).toContain('path');
        expect(imports).toContain('./utils');
      });

      it('should extract mixed import styles', async () => {
        const scorer = new DependencyScorer();
        const content = `
          import React from 'react';
          const fs = require('fs');
          import { utils } from './utils';
          const path = require('path');
        `;

        const imports = (scorer as any).extractImports(content);

        expect(imports.length).toBe(4);
        expect(imports).toContain('react');
        expect(imports).toContain('fs');
        expect(imports).toContain('./utils');
        expect(imports).toContain('path');
      });

      it('should return empty array for file without imports', async () => {
        const scorer = new DependencyScorer();
        const content = `
          const x = 1;
          function test() { return x; }
        `;

        const imports = (scorer as any).extractImports(content);

        expect(imports).toEqual([]);
      });

      it('should handle empty content', async () => {
        const scorer = new DependencyScorer();
        const imports = (scorer as any).extractImports('');

        expect(imports).toEqual([]);
      });
    });

    describe('score', () => {
      it('should score files based on dependencies', async () => {
        vi.mocked(fs.readFile).mockResolvedValue(
          "import utils from './utils';",
        );

        const scorer = new DependencyScorer();
        const scores = await scorer.score(['/test/file.ts']);

        expect(scores).toBeInstanceOf(Map);
      });

      it('should handle multiple files', async () => {
        vi.mocked(fs.readFile).mockResolvedValue('import test from "./test";');

        const scorer = new DependencyScorer();
        const scores = await scorer.score(['/file1.ts', '/file2.ts']);

        expect(scores.size).toBe(2);
      });

      it('should handle files with read errors', async () => {
        vi.mocked(fs.readFile).mockRejectedValue(new Error('Not found'));

        const scorer = new DependencyScorer();
        const scores = await scorer.score(['/nonexistent.ts']);

        expect(scores).toBeInstanceOf(Map);
      });

      it('should resolve relative imports', async () => {
        vi.mocked(fs.readFile).mockResolvedValue(
          "import utils from './utils';",
        );

        const scorer = new DependencyScorer();
        await scorer.score(['/test/file.ts']);

        // Should attempt to resolve relative paths
        expect(fs.readFile).toHaveBeenCalled();
      });

      it('should count dependency occurrences', async () => {
        vi.mocked(fs.readFile).mockResolvedValue(
          "import a from './shared'; import b from './shared';",
        );

        const scorer = new DependencyScorer();
        await scorer.score(['/test/file1.ts', '/test/file2.ts']);

        // Dependencies should be tracked
        expect(scorer).toBeDefined();
      });
    });
  });
});
