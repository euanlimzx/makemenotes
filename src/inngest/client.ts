import { Inngest, EventSchemas } from "inngest";

type Events = {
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

export const inngest = new Inngest({
  id: "makemenotes",
  schemas: new EventSchemas().fromRecord<Events>(),
});
