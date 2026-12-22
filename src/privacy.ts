type ScanPayload = {
  url: string;
  screenshot?: string;
};

export function createEphemeralScan() {
  let payload: ScanPayload | null = null;

  return {
    setPayload(nextPayload: ScanPayload) {
      payload = nextPayload;
    },
    readPayload() {
      return payload;
    },
    async cleanup() {
      payload = null;
    },
  };
}
