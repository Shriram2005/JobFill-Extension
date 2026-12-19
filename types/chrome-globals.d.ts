// Minimal ambient type declarations for Chrome Extension MV3 & JobFill globals.
// Keeps `tsc -p tsconfig.json` fast and zero-runtime-dependency while catching
// real undefined-variable, missing-property, and typo bugs across JS files.

declare var chrome: {
  runtime: {
    id?: string;
    onMessage: { addListener(cb: (message: any, sender: any, sendResponse: (res?: any) => void) => any): void };
    onInstalled: { addListener(cb: (details: { reason: string }) => void): void };
    sendMessage(message: any): Promise<any>;
    getURL(path: string): string;
    openOptionsPage(): void;
  };
  storage: {
    local: {
      get(keys?: string | string[] | Record<string, any> | null): Promise<Record<string, any>>;
      set(items: Record<string, any>): Promise<void>;
      remove(keys: string | string[]): Promise<void>;
    };
    onChanged: {
      addListener(cb: (changes: Record<string, { oldValue?: any; newValue?: any }>, areaName: string) => void): void;
    };
  };
  tabs: {
    query(queryInfo: { active?: boolean; currentWindow?: boolean }): Promise<Array<{ id?: number; url?: string; title?: string }>>;
    create(createProperties: { url?: string }): Promise<any>;
    sendMessage(tabId: number, message: any): Promise<any>;
  };
  scripting: {
    executeScript(injection: { target: { tabId: number; allFrames?: boolean }; files: string[] }): Promise<any>;
  };
  commands: {
    onCommand: { addListener(cb: (command: string) => any): void };
  };
};

declare var CONFIG: { GEMINI_API_KEY?: string } | undefined;
declare function importScripts(...urls: string[]): void;
declare var module: { exports: any } | undefined;
declare function require(id: string): any;
declare var global: any;

declare var JOBFILL_DEFAULTS: {
  MAPPING_MODEL: string;
  WRITING_MODEL: string;
  API_URL: string;
  MAPPING_MAX_TOKENS: number;
  WRITING_MAX_TOKENS: number;
  NEEDS_INPUT_TOKEN: string;
  STORAGE_KEYS: {
    API_KEY: string;
    PROFILE: string;
    MAPPING_MODEL: string;
    WRITING_MODEL: string;
    LOG: string;
    RESUMES: string;
    USER_MEMORY: string;
    APPLICATIONS: string;
    OVERWRITE_EXISTING: string;
    COVER_LETTERS: string;
    PROFILE_PHOTO: string;
    SHOW_REVIEW_POPOVERS: string;
  };
  MAX_LOG_ENTRIES: number;
  MAX_MEMORY_ENTRIES: number;
  MAX_APPLICATIONS: number;
};

declare function jobfillBuildRules(profile: any): any[];
declare function jobfillMatchField(field: any, profile: any, compiledRules?: any[]): string | null;
declare function jobfillMatchSelectOption(field: any, profile: any, compiledRules?: any[]): string | null;
declare function jobfillMatchRadioGroup(field: any, profile: any, compiledRules?: any[]): any;
declare function jobfillFormatDate(val: any, matchType: string): string;
declare function jobfillIsSensitiveFieldLabel(labelOrName: any): boolean;
declare function jobfillNormalizeQuestionKey(text: any): string;
declare function jobfillTokenize(text: any): string[];
declare function jobfillCalculateQuestionSimilarity(queryTokens: string[], queryText: string, memoryQuestion: string): number;
declare function jobfillFindBestMemoryEntry(query: any, memory: any): any;
declare function jobfillMatchMemory(field: any, memory: any): any;

interface Window {
  _jobfillRunning?: boolean;
  _jobfillNoAutoRun?: boolean;
  _jobfillActiveBar?: any;
  _jobfillSnapshot?: Map<string, any>;
  _jobfillFieldIds?: WeakMap<Element, string>;
  _jobfillElements?: Map<string, WeakRef<Element>>;
  _jobfillFieldSequence?: number;
  _jobfillManualFields?: Array<{ el: any; field: any; reason: string }>;
  _jobfillHighlightedElements?: Element[];
  _jobfillRunListenerBound?: boolean;
  jobfillRun?: () => Promise<void>;
  jobfillUndoFill?: () => number;
}
