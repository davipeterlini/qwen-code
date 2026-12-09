/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from 'vitest';
import {
  getResponseTextFromParts,
  getFunctionCalls,
  getFunctionCallsFromParts,
  getFunctionCallsAsJson,
  getFunctionCallsFromPartsAsJson,
  getStructuredResponse,
  getStructuredResponseFromParts,
} from './generateContentResponseUtilities.js';
import type { GenerateContentResponse, Part } from '@google/genai';

describe('generateContentResponseUtilities', () => {
  describe('getResponseTextFromParts', () => {
    it('should extract text from parts', () => {
      const parts: Part[] = [
        { text: 'Hello' },
        { text: ' ' },
        { text: 'World' },
      ];

      const result = getResponseTextFromParts(parts);

      expect(result).toBe('Hello World');
    });

    it('should return undefined for empty parts', () => {
      const result = getResponseTextFromParts([]);
      expect(result).toBeUndefined();
    });

    it('should return undefined for null parts', () => {
      const result = getResponseTextFromParts(null as any);
      expect(result).toBeUndefined();
    });

    it('should filter out non-text parts', () => {
      const parts: Part[] = [
        { text: 'Hello' },
        { functionCall: { name: 'test', args: {} } },
        { text: 'World' },
      ];

      const result = getResponseTextFromParts(parts);
      expect(result).toBe('HelloWorld');
    });

    it('should handle parts with undefined text', () => {
      const parts: Part[] = [{ text: 'Hello' }, {} as Part, { text: 'World' }];

      const result = getResponseTextFromParts(parts);
      expect(result).toBe('HelloWorld');
    });
  });

  describe('getFunctionCalls', () => {
    it('should extract function calls from response', () => {
      const response: GenerateContentResponse = {
        candidates: [
          {
            content: {
              parts: [
                { functionCall: { name: 'func1', args: { key: 'value' } } },
                { functionCall: { name: 'func2', args: {} } },
              ],
            },
          },
        ],
      };

      const result = getFunctionCalls(response);

      expect(result).toHaveLength(2);
      expect(result?.[0].name).toBe('func1');
      expect(result?.[1].name).toBe('func2');
    });

    it('should return undefined when no function calls', () => {
      const response: GenerateContentResponse = {
        candidates: [
          {
            content: {
              parts: [{ text: 'Just text' }],
            },
          },
        ],
      };

      const result = getFunctionCalls(response);
      expect(result).toBeUndefined();
    });

    it('should return undefined for empty candidates', () => {
      const response: GenerateContentResponse = {
        candidates: [],
      };

      const result = getFunctionCalls(response);
      expect(result).toBeUndefined();
    });

    it('should return undefined for undefined candidates', () => {
      const response: GenerateContentResponse = {};

      const result = getFunctionCalls(response);
      expect(result).toBeUndefined();
    });

    it('should return undefined when content is missing', () => {
      const response: GenerateContentResponse = {
        candidates: [{}],
      };

      const result = getFunctionCalls(response);
      expect(result).toBeUndefined();
    });

    it('should return undefined when parts is missing', () => {
      const response: GenerateContentResponse = {
        candidates: [
          {
            content: {},
          },
        ],
      };

      const result = getFunctionCalls(response);
      expect(result).toBeUndefined();
    });
  });

  describe('getFunctionCallsFromParts', () => {
    it('should extract function calls from parts', () => {
      const parts: Part[] = [
        { functionCall: { name: 'func1', args: {} } },
        { text: 'Hello' },
        { functionCall: { name: 'func2', args: { key: 'value' } } },
      ];

      const result = getFunctionCallsFromParts(parts);

      expect(result).toHaveLength(2);
      expect(result?.[0].name).toBe('func1');
      expect(result?.[1].name).toBe('func2');
    });

    it('should return undefined for empty parts', () => {
      const result = getFunctionCallsFromParts([]);
      expect(result).toBeUndefined();
    });

    it('should return undefined for null parts', () => {
      const result = getFunctionCallsFromParts(null as any);
      expect(result).toBeUndefined();
    });

    it('should return undefined when no function calls in parts', () => {
      const parts: Part[] = [{ text: 'Hello' }, { text: 'World' }];

      const result = getFunctionCallsFromParts(parts);
      expect(result).toBeUndefined();
    });
  });

  describe('getFunctionCallsAsJson', () => {
    it('should return function calls as JSON string', () => {
      const response: GenerateContentResponse = {
        candidates: [
          {
            content: {
              parts: [
                { functionCall: { name: 'func1', args: { key: 'value' } } },
              ],
            },
          },
        ],
      };

      const result = getFunctionCallsAsJson(response);

      expect(result).toContain('"name": "func1"');
      expect(result).toContain('"args":');
    });

    it('should return undefined when no function calls', () => {
      const response: GenerateContentResponse = {
        candidates: [
          {
            content: {
              parts: [{ text: 'Text only' }],
            },
          },
        ],
      };

      const result = getFunctionCallsAsJson(response);
      expect(result).toBeUndefined();
    });

    it('should format JSON with indentation', () => {
      const response: GenerateContentResponse = {
        candidates: [
          {
            content: {
              parts: [{ functionCall: { name: 'test', args: {} } }],
            },
          },
        ],
      };

      const result = getFunctionCallsAsJson(response);

      // Should be formatted with 2-space indentation
      expect(result).toContain('\n');
    });
  });

  describe('getFunctionCallsFromPartsAsJson', () => {
    it('should return function calls from parts as JSON', () => {
      const parts: Part[] = [
        { functionCall: { name: 'func1', args: { key: 'value' } } },
      ];

      const result = getFunctionCallsFromPartsAsJson(parts);

      expect(result).toContain('"name": "func1"');
    });

    it('should return undefined for empty parts', () => {
      const result = getFunctionCallsFromPartsAsJson([]);
      expect(result).toBeUndefined();
    });

    it('should return undefined for null parts', () => {
      const result = getFunctionCallsFromPartsAsJson(null as any);
      expect(result).toBeUndefined();
    });
  });

  describe('getStructuredResponse', () => {
    it('should return both text and function calls', () => {
      const response: GenerateContentResponse = {
        candidates: [
          {
            content: {
              parts: [
                { text: 'Processing request' },
                { functionCall: { name: 'func1', args: {} } },
              ],
            },
          },
        ],
      };

      const result = getStructuredResponse(response);

      expect(result).toContain('Processing request');
      expect(result).toContain('"name": "func1"');
    });

    it('should return only text when no function calls', () => {
      const response: GenerateContentResponse = {
        candidates: [
          {
            content: {
              parts: [{ text: 'Text only' }],
            },
          },
        ],
      };

      const result = getStructuredResponse(response);
      expect(result).toBe('Text only');
    });

    it('should return only function calls when no text', () => {
      const response: GenerateContentResponse = {
        candidates: [
          {
            content: {
              parts: [{ functionCall: { name: 'func1', args: {} } }],
            },
          },
        ],
      };

      const result = getStructuredResponse(response);
      expect(result).toContain('"name": "func1"');
    });

    it('should return undefined for empty response', () => {
      const response: GenerateContentResponse = {};

      const result = getStructuredResponse(response);
      expect(result).toBeUndefined();
    });

    it('should return undefined for empty candidates', () => {
      const response: GenerateContentResponse = {
        candidates: [],
      };

      const result = getStructuredResponse(response);
      expect(result).toBeUndefined();
    });
  });

  describe('getStructuredResponseFromParts', () => {
    it('should return both text and function calls from parts', () => {
      const parts: Part[] = [
        { text: 'Processing' },
        { functionCall: { name: 'func1', args: {} } },
      ];

      const result = getStructuredResponseFromParts(parts);

      expect(result).toContain('Processing');
      expect(result).toContain('"name": "func1"');
    });

    it('should return only text when no function calls', () => {
      const parts: Part[] = [{ text: 'Text only' }];

      const result = getStructuredResponseFromParts(parts);
      expect(result).toBe('Text only');
    });

    it('should return only function calls when no text', () => {
      const parts: Part[] = [{ functionCall: { name: 'func1', args: {} } }];

      const result = getStructuredResponseFromParts(parts);
      expect(result).toContain('"name": "func1"');
    });

    it('should return undefined for empty parts', () => {
      const result = getStructuredResponseFromParts([]);
      expect(result).toBeUndefined();
    });

    it('should return undefined for null parts', () => {
      const result = getStructuredResponseFromParts(null as any);
      expect(result).toBeUndefined();
    });
  });
});
