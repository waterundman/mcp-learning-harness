'use client';

import { useState, useCallback } from 'react';
import type { SubGraph } from '../lib/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export function useGraph() {
  const [graphData, setGraphData] = useState<SubGraph | null>(null);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchGraph = useCallback(async (conceptKey: string, depth: number = 2) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/graph/${encodeURIComponent(conceptKey)}?depth=${depth}`);
      const data = await res.json();
      setGraphData(data);
    } catch (err) {
      console.error('Failed to fetch graph:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchAllConcepts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/graph`);
      const data = await res.json();
      setGraphData({ nodes: data, edges: [], rootKey: 'all', depth: 0 });
    } catch (err) {
      console.error('Failed to fetch concepts:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  return { graphData, selectedNode, setSelectedNode, loading, fetchGraph, fetchAllConcepts };
}
