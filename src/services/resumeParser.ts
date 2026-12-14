import mammoth from 'mammoth';
import { extractText } from 'unpdf';
import { Type } from '@google/genai';
import type { ExtractedResumeData } from '../types/career.ts';
import {
  generateContentResilient,
  PRIMARY_AGENT_MODEL,
  safeJsonParse,
} from './geminiClient.ts';

export async function extractRawTextFromBuffer(params: {
  buffer: Buffer;
  mimeType: string;
  originalName: string;
}): Promise<{ text: string; needsMultimodalFallback: boolean }> {
  const lowerName = params.originalName.toLowerCase();
  const isPdf = params.mimeType === 'application/pdf' || lowerName.endsWith('.pdf');
  const isDocx =
    params.mimeType ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    lowerName.endsWith('.docx');

  if (isDocx) {
    const result = await mammoth.extractRawText({ buffer: params.buffer });
    const text = (result.value || '').trim();
    return { text, needsMultimodalFallback: false };
  }

  if (isPdf) {
    try {
      const uint8 = new Uint8Array(params.buffer);
      const extracted = await extractText(uint8, { mergePages: true });
      const text = (extracted.text || '').trim();
      return {
        text,
        needsMultimodalFallback: text.length < 80,
      };
    } catch (error) {
      console.warn('PDF text extraction fallback triggered:', error);
      return { text: '', needsMultimodalFallback: true };
    }
  }

  // Plain text fallback if .txt uploaded
  if (params.mimeType.startsWith('text/') || lowerName.endsWith('.txt')) {
    return { text: params.buffer.toString('utf8').trim(), needsMultimodalFallback: false };
  }

  throw new Error('Unsupported file format. Please upload a PDF or DOCX resume.');
}

const extractedResumeSchema = {
  type: Type.OBJECT,
  properties: {
    fullName: { type: Type.STRING },
    email: { type: Type.STRING },
    phone: { type: Type.STRING },
    location: { type: Type.STRING },
    headline: { type: Type.STRING },
    summary: { type: Type.STRING },
    technicalSkills: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          proficiency: { type: Type.STRING },
          evidence: { type: Type.STRING },
        },
        required: ['name', 'proficiency', 'evidence'],
      },
    },
    softSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
    education: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          degree: { type: Type.STRING },
          institution: { type: Type.STRING },
          year: { type: Type.STRING },
          field: { type: Type.STRING },
        },
        required: ['degree', 'institution', 'year', 'field'],
      },
    },
    experience: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          role: { type: Type.STRING },
          company: { type: Type.STRING },
          duration: { type: Type.STRING },
          highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['role', 'company', 'duration', 'highlights'],
      },
    },
    certifications: { type: Type.ARRAY, items: { type: Type.STRING } },
    projects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          description: { type: Type.STRING },
          technologies: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['name', 'description', 'technologies'],
      },
    },
    missingInformation: { type: Type.ARRAY, items: { type: Type.STRING } },
    extractionConfidenceNote: { type: Type.STRING },
  },
  required: [
    'fullName',
    'email',
    'phone',
    'location',
    'headline',
    'summary',
    'technicalSkills',
    'softSkills',
    'education',
    'experience',
    'certifications',
    'projects',
    'missingInformation',
    'extractionConfidenceNote',
  ],
};

export async function parseResumeWithAI(params: {
  rawText: string;
  fileBuffer?: Buffer;
  mimeType?: string;
}): Promise<ExtractedResumeData> {
  const systemInstruction = `You are a strictly factual Resume Information Extraction Engine.
Rules:
1. Extract ONLY facts explicitly present in the provided resume document.
2. NEVER invent skills, certifications, degrees, employers, dates, or achievements not present in the source.
3. If any standard resume field (e.g., email, phone, location, certifications, measurable project outcomes, dates) is absent, leave that string empty or array empty and explicitly list what is missing in 'missingInformation'.
4. For each technical skill, assign proficiency ONLY as 'Beginner', 'Intermediate', 'Advanced', or 'Expert' based strictly on stated experience, years, or project evidence, and quote the evidence briefly.`;

  const contents =
    params.fileBuffer && params.mimeType === 'application/pdf' && params.rawText.length < 80
      ? {
          parts: [
            {
              inlineData: {
                mimeType: 'application/pdf',
                data: params.fileBuffer.toString('base64'),
              },
            },
            {
              text: 'Extract structured resume information from this PDF document strictly following the schema and factual extraction rules.',
            },
          ],
        }
      : `Extract structured resume information from the following resume text:\n\n---\n${params.rawText.slice(0, 35000)}\n---`;

  const response = await generateContentResilient({
    model: PRIMARY_AGENT_MODEL,
    contents,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: extractedResumeSchema,
    },
  });

  return safeJsonParse<ExtractedResumeData>(response.text, 'Resume Extraction Engine');
}
