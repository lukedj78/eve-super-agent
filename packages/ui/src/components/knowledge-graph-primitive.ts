import { definePrimitive } from '@ui-sdk/core'

import type { KnowledgeGraphEdge, KnowledgeGraphNode } from '@eve-super-agent/ui/components/knowledge-graph-model'

type KnowledgeGraphOptions = {
  /** The nodes on screen: the graph after its filters and focus. */
  nodes?: KnowledgeGraphNode[]
  edges?: KnowledgeGraphEdge[]
  selectedId?: string | null
  onSelect?: (id: string) => void
  onOpen?: (id: string) => void
  onDeselect?: () => void
}

type KnowledgeGraphState = {
  nodes: KnowledgeGraphNode[]
  edges: KnowledgeGraphEdge[]
  selected: string | null
}

const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, ' ').trim()

const knowledgeGraph = definePrimitive({
  name: 'knowledge-graph',
  options: {
    nodes: 'list',
    edges: 'list',
    selectedId: 'string',
    onSelect: 'callback',
    onOpen: 'callback',
    onDeselect: 'callback',
  },
  state: (options: KnowledgeGraphOptions): KnowledgeGraphState => ({
    nodes: options.nodes ?? [],
    edges: options.edges ?? [],
    selected: options.selectedId ?? null,
  }),
  sync: (options) => ({ nodes: options.nodes ?? [], edges: options.edges ?? [], selected: options.selectedId ?? null }),
  api: (context) => {
    const links = (id: string) =>
      context.store.get().edges.filter((edge) => edge.source !== edge.target && (edge.source === id || edge.target === id)).length
    /** A node on screen by its id or its label; an error that lists them when none matches. */
    const find = (wanted: string) => {
      const { nodes } = context.store.get()
      const node = nodes.find((each) => each.id === wanted) ?? nodes.find((each) => normalize(each.label) === normalize(wanted))
      if (!node) throw new Error(`No node "${wanted}" on screen. The nodes: ${nodes.map((each) => each.label).join(', ')}.`)
      return node
    }
    return {
      /**
       * Each node on screen as an item: its id as the value, and a line that reads it, like
       * { value: "refunds", label: "Refunds: note, 4 links, selected" }.
       */
      items: () => {
        const { nodes, selected } = context.store.get()
        return nodes.map((node) => {
          const count = links(node.id)
          const facts = [
            node.kind ?? 'note',
            count === 1 ? '1 link' : `${count} links`,
            node.status === 'stale' ? 'sources changed' : node.status === 'draft' ? 'draft' : null,
            node.id === selected ? 'selected' : null,
          ].filter(Boolean)
          return { value: node.id, label: `${node.label}: ${facts.join(', ')}` }
        })
      },
      /** Chooses a node, as a click or Space does: its neighbours stay bright and the rest fade. */
      select(node: string) {
        const onSelect = context.options().onSelect
        if (!onSelect) throw new Error('Choosing a node does nothing in this graph.')
        onSelect(find(node).id)
        return true
      },
      /** Opens a node's note or document, as a double click or Enter does. */
      open(node: string) {
        const onOpen = context.options().onOpen
        if (!onOpen) throw new Error('Nodes do not open in this graph.')
        onOpen(find(node).id)
        return true
      },
      /** Clears the choice, as Escape or a click on the empty graph does. */
      clear() {
        const onDeselect = context.options().onDeselect
        if (!onDeselect) throw new Error('This graph keeps its choice.')
        if (context.store.get().selected === null) throw new Error('No node is chosen.')
        onDeselect()
        return true
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      role: 'figure',
      state: (state) => ({ selected: state.selected }),
      attrs: () => ({ 'data-slot': 'knowledge-graph' }),
    }),
  }),
  agent: {
    actions: ['select', 'open', 'clear'],
    items: (api) => api.items(),
  },
})

export { knowledgeGraph }
export type { KnowledgeGraphOptions }
