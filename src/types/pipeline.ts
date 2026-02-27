// Inngest event types
export type TranscriptEvents = {
  "transcript/submitted": {
    data: {
      transcriptId: string;
      rawContent: string;
      userEmail: string;
    };
  };
  "transcript/ingested": {
    data: {
      transcriptId: string;
    };
  };
  "transcript/topics.extracted": {
    data: {
      transcriptId: string;
    };
  };
  "transcript/boundaries.detected": {
    data: {
      transcriptId: string;
    };
  };
};

export interface TopicOutline {
  title: string;
  topics: Array<{
    name: string;
    subtopics: string[];
    estimatedLineRange: [number, number];
  }>;
}

export interface BoundaryInfo {
  topicName: string;
  subtopics: string[];
  startLine: number;
  endLine: number;
}

export interface EnrichedOutline extends TopicOutline {
  boundaries: BoundaryInfo[];
}
