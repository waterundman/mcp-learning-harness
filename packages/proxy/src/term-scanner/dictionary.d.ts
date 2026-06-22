export interface TermDefinition {
    term: string;
    domain: string;
    l1_concept: string;
    l2_usage: string;
    l3_parameters: string;
    l4_principle: string;
}
export declare const filesystemTerms: TermDefinition[];
export declare function lookupTerm(term: string): TermDefinition | null;
export declare function searchTerms(query: string): TermDefinition[];
//# sourceMappingURL=dictionary.d.ts.map