import type { ElementMatch } from "./match";
import { isWithin, type ElementNode, type ElementTree } from "./tree";

/** Layout places boxes on a grid of 1/64 of a pixel, so anything closer is the same place. */
const EPSILON = 0.05;
const SIBLING_REACH = 16;
/** How many levels up two elements can share an ancestor and still count as lined up, like cells in a table. */
const COUSIN_REACH = 3;

export type GeometryChange = "resized" | "moved";

/** An element that moved or resized on its own, and the elements that moved or resized because of it, itself first. */
export type GeometrySource = { change: GeometryChange; affected: number[] };

type Axis = 0 | 1;
type Span = [number, number];

const AXES = [0, 1] as const;

const anyRelation = () => [0, 1, 2];

const spanOf = (node: ElementNode, axis: Axis): Span =>
  axis === 0 ? [node.x, node.x + node.width] : [node.y, node.y + node.height];

/** The room a box takes up in its parent along an axis: its border box and its margins. */
const roomOf = (node: ElementNode, axis: Axis): Span => {
  const [top, right, bottom, left] = node.margin;
  return axis === 0
    ? [node.x - left, node.x + node.width + right]
    : [node.y - top, node.y + node.height + bottom];
};

const anchorsOf = ([start, end]: Span) => [start, end, (start + end) / 2] as const;

const same = (a: number, b: number) => Math.abs(a - b) <= EPSILON;

const overlaps = ([start, end]: Span, [otherStart, otherEnd]: Span) =>
  Math.min(end, otherEnd) - Math.max(start, otherStart) > EPSILON;

/**
 * Whether a box's size along an axis follows what's in it: it keeps its
 * insets to its content, or keeps one of them and changes size the same way
 * its content did by no more, like a line of inline content held at its line
 * height.
 */
const followsContent = (before: Span, after: Span, beforeUnion: Span, afterUnion: Span) => {
  const keepsStart = same(afterUnion[0] - after[0], beforeUnion[0] - before[0]);
  const keepsEnd = same(after[1] - afterUnion[1], before[1] - beforeUnion[1]);
  if (keepsStart && keepsEnd) {
    return true;
  }
  const grew = after[1] - after[0] - (before[1] - before[0]);
  const contentGrew = afterUnion[1] - afterUnion[0] - (beforeUnion[1] - beforeUnion[0]);
  return (
    (keepsStart || keepsEnd) &&
    !same(contentGrew, 0) &&
    Math.sign(grew) === Math.sign(contentGrew) &&
    Math.abs(grew) <= Math.abs(contentGrew) + EPSILON
  );
};

type Pin = { pinned: boolean; relation: boolean; edges: number[]; grounded: boolean };

type Explanation = {
  explained: boolean;
  extentExplained: boolean;
  edges: number[];
  grounded: boolean;
};

/** The groups of nodes that all reach each other, by Tarjan's algorithm. */
const stronglyConnected = (nodes: number[], edgesOf: (node: number) => number[]): number[][] => {
  const order = new Map<number, number>();
  const low = new Map<number, number>();
  const stack: number[] = [];
  const onStack = new Set<number>();
  const components: number[][] = [];
  const popUntil = (node: number, component: number[]): number[] => {
    const member = stack.pop()!;
    onStack.delete(member);
    return member === node ? [...component, member] : popUntil(node, [...component, member]);
  };
  const visit = (node: number): void => {
    order.set(node, order.size);
    low.set(node, order.get(node)!);
    stack.push(node);
    onStack.add(node);
    edgesOf(node).forEach((next) => {
      if (!order.has(next)) {
        visit(next);
        low.set(node, Math.min(low.get(node)!, low.get(next)!));
      } else if (onStack.has(next)) {
        low.set(node, Math.min(low.get(node)!, order.get(next)!));
      }
    });
    if (low.get(node) === order.get(node)) {
      components.push(popUntil(node, []));
    }
  };
  nodes.forEach((node) => (order.has(node) ? undefined : visit(node)));
  return components;
};

/**
 * Finds the elements that moved or changed size on their own, rather than
 * because something near them did. Each edge of an element that moved has to be
 * explained by a relation that held on both sides, like keeping its gap to the
 * sibling before it, its inset in its parent, or its centre, or by its content
 * having changed size. An element left unexplained is a source of the change.
 * Where relations only explain each other round in a circle, the innermost
 * elements with an edit to their styling or content in them are the sources,
 * or else the innermost that changed size, or else the first in the page that moved.
 *
 * `contentChanged` flags the baseline boxes whose own content changed, and
 * `restyled` those whose class or style attributes changed.
 */
export const geometrySources = (
  baseline: ElementTree,
  current: ElementTree,
  { currentOf, baselineOf }: ElementMatch,
  contentChanged: Uint8Array,
  restyled: Uint8Array,
): Map<number, GeometrySource> => {
  const id = (index: number, axis: Axis) => index * 2 + axis;
  const spans = (index: number, axis: Axis): [Span, Span] => [
    spanOf(baseline.nodes[index]!, axis),
    spanOf(current.nodes[currentOf[index]!]!, axis),
  ];
  const matched = baseline.nodes.filter((node) => currentOf[node.index]! >= 0);

  const changed = new Uint8Array(baseline.nodes.length * 2);
  const resized = new Uint8Array(baseline.nodes.length * 2);
  matched.forEach((node) =>
    AXES.forEach((axis) => {
      const [before, after] = spans(node.index, axis);
      changed[id(node.index, axis)] =
        same(before[0], after[0]) && same(before[1], after[1]) ? 0 : 1;
      resized[id(node.index, axis)] = same(before[1] - before[0], after[1] - after[0]) ? 0 : 1;
    }),
  );
  const causeInside = Uint8Array.from(
    baseline.nodes,
    (node) => restyled[node.index]! | contentChanged[node.index]!,
  );
  for (let index = baseline.nodes.length - 1; index >= 0; index--) {
    const parent = baseline.nodes[index]!.parent;
    if (parent >= 0 && causeInside[index]) {
      causeInside[parent] = 1;
    }
  }
  const changedOn = AXES.map((axis) =>
    matched.filter((node) => changed[id(node.index, axis)]).map((node) => node.index),
  );

  const siblingsOf = (tree: ElementTree, index: number) => {
    const parent = tree.nodes[index]!.parent;
    return parent < 0 ? tree.roots : tree.nodes[parent]!.children;
  };
  const positionOf = new Int32Array(baseline.nodes.length);
  baseline.nodes.forEach((node) =>
    siblingsOf(baseline, node.index).forEach((sibling, position) => {
      positionOf[sibling] = position;
    }),
  );
  const edgeKey = (value: number) => Math.round(value * 4);
  const byEdge = AXES.map((axis) => {
    const found = new Map<number, number[]>();
    changedOn[axis]!.forEach((index) =>
      spanOf(baseline.nodes[index]!, axis).forEach((edge) => {
        const key = edgeKey(edge);
        const lined = found.get(key);
        if (lined) {
          lined.push(index);
        } else {
          found.set(key, [index]);
        }
      }),
    );
    return found;
  });
  /**
   * Changed elements lined up with an element along one of its edges within the
   * same small structure, like cells in one column of a table.
   */
  const alignedWith = (index: number, axis: Axis) =>
    [
      ...new Set(
        spanOf(baseline.nodes[index]!, axis).flatMap(
          (edge) => byEdge[axis]!.get(edgeKey(edge)) ?? [],
        ),
      ),
    ]
      .filter(
        (other) =>
          other !== index &&
          !isWithin(baseline, other, index) &&
          !isWithin(baseline, index, other) &&
          isWithin(baseline, other, ancestorAbove(index, COUSIN_REACH)),
      )
      .slice(0, SIBLING_REACH);
  const ancestorAbove = (index: number, levels: number): number => {
    const parent = baseline.nodes[index]!.parent;
    return levels === 0 || parent < 0 ? index : ancestorAbove(parent, levels - 1);
  };

  const ancestorsOf = (index: number): number[] => {
    const parent = baseline.nodes[index]!.parent;
    return parent < 0 ? [] : [parent, ...ancestorsOf(parent)];
  };

  const unionOf = (tree: ElementTree, index: number, axis: Axis): Span | null => {
    const spansInFlow = tree.nodes[index]!.children.filter(
      (child) => tree.nodes[child]!.inFlow,
    ).map((child) => roomOf(tree.nodes[child]!, axis));
    return spansInFlow.length === 0
      ? null
      : spansInFlow.reduce(([start, end], [childStart, childEnd]) => [
          Math.min(start, childStart),
          Math.max(end, childEnd),
        ]);
  };
  const contentSized = new Uint8Array(baseline.nodes.length * 2);
  matched.forEach((node) =>
    AXES.forEach((axis) => {
      const beforeUnion = unionOf(baseline, node.index, axis);
      const afterUnion = unionOf(current, currentOf[node.index]!, axis);
      const [before, after] = spans(node.index, axis);
      contentSized[id(node.index, axis)] =
        beforeUnion && afterUnion && followsContent(before, after, beforeUnion, afterUnion) ? 1 : 0;
    }),
  );
  const childrenChanged = (index: number) =>
    baseline.nodes[index]!.children.some((child) => currentOf[child]! < 0) ||
    current.nodes[currentOf[index]!]!.children.some((child) => baselineOf[child]! < 0);

  const inFlowNeighbor = (tree: ElementTree, index: number, step: -1 | 1) => {
    const siblings = siblingsOf(tree, index);
    const from = siblings.indexOf(index);
    const found = (step < 0 ? siblings.slice(0, from).reverse() : siblings.slice(from + 1)).find(
      (sibling) => tree.nodes[sibling]!.inFlow,
    );
    return found ?? -1;
  };
  const flowOf = (index: number) => {
    const after = currentOf[index]!;
    const neighbors = ([-1, 1] as const).map((step) => ({
      before: inFlowNeighbor(baseline, index, step),
      after: inFlowNeighbor(current, after, step),
    }));
    const unmatched = neighbors.map(
      ({ before, after: next }) =>
        (before >= 0 && currentOf[before]! < 0) || (next >= 0 && baselineOf[next]! < 0),
    );
    const previous = neighbors[0]!.before;
    const lines = (node: ElementNode, other: ElementNode) =>
      AXES.map((axis) =>
        overlaps(spanOf(node, (1 - axis) as Axis), spanOf(other, (1 - axis) as Axis)),
      );
    const wrapped =
      previous >= 0 &&
      currentOf[previous]! >= 0 &&
      lines(baseline.nodes[index]!, baseline.nodes[previous]!).some(
        (shared, axis) =>
          shared !== lines(current.nodes[after]!, current.nodes[currentOf[previous]!]!)[axis],
      );
    const parent = baseline.nodes[index]!.parent;
    const wrapEdges = wrapped
      ? [previous, parent]
          .filter((reference) => reference >= 0)
          .flatMap((reference) => AXES.map((axis) => id(reference, axis)))
          .filter((node) => changed[node])
      : [];
    return { unmatched, wrapped, wrapEdges };
  };

  const preserved = (
    index: number,
    reference: number,
    anchor: number,
    axis: Axis,
    others: readonly number[],
  ) => {
    const [before, after] = spans(index, axis);
    const [referenceBefore, referenceAfter] = spans(reference, axis);
    const own = [anchorsOf(before)[anchor]!, anchorsOf(after)[anchor]!];
    return others.some((other) =>
      same(
        own[1]! - anchorsOf(referenceAfter)[other]!,
        own[0]! - anchorsOf(referenceBefore)[other]!,
      ),
    );
  };

  /**
   * Which edges of an ancestor each edge of an element can be explained by. An
   * ancestor that wraps its content takes its far edge and centre from that
   * content, so those can't explain the element that sets them, and an element
   * further down only by the ancestor's start.
   */
  const relationsWithin = (index: number, ancestor: number, axis: Axis) => {
    if (!(resized[id(ancestor, axis)] && contentSized[id(ancestor, axis)])) {
      return anyRelation;
    }
    const startOnly = (anchor: number) => (anchor === 0 ? [0] : []);
    if (baseline.nodes[index]!.parent !== ancestor) {
      return startOnly;
    }
    const before = roomOf(baseline.nodes[index]!, axis);
    const after = roomOf(current.nodes[currentOf[index]!]!, axis);
    const beforeUnion = unionOf(baseline, ancestor, axis)!;
    const afterUnion = unionOf(current, currentOf[ancestor]!, axis)!;
    const setsEnd = same(before[1], beforeUnion[1]) || same(after[1], afterUnion[1]);
    return setsEnd ? startOnly : (anchor: number) => [anchor];
  };

  const explainExtent = (index: number, axis: Axis, relations: Pin[]) => {
    const node = baseline.nodes[index]!;
    if (!resized[id(index, axis)]) {
      return { explained: true, edges: [], grounded: false };
    }
    if (childrenChanged(index) || contentChanged[index] === 1) {
      return { explained: true, edges: [], grounded: true };
    }
    if (contentSized[id(index, axis)]) {
      return {
        explained: true,
        edges: node.children
          .filter((child) => currentOf[child]! >= 0 && changed[id(child, axis)])
          .map((child) => id(child, axis)),
        grounded: false,
      };
    }
    if (relations.length >= 2) {
      return { explained: true, edges: relations.flatMap((pin) => pin.edges), grounded: false };
    }
    if (node.parent >= 0 && resized[id(node.parent, axis)] && proportional(index, axis)) {
      return { explained: true, edges: [id(node.parent, axis)], grounded: false };
    }
    return { explained: false, edges: [], grounded: false };
  };

  const explain = (index: number, axis: Axis): Explanation => {
    const node = baseline.nodes[index]!;
    const [before, after] = spans(index, axis);
    const position = positionOf[index]!;
    const references = [
      ...ancestorsOf(index).map((reference) => ({
        reference,
        relatesBy: relationsWithin(index, reference, axis),
      })),
      ...siblingsOf(baseline, index)
        .slice(Math.max(0, position - SIBLING_REACH), position + SIBLING_REACH + 1)
        .filter((sibling) => sibling !== index)
        .map((reference) => ({ reference, relatesBy: anyRelation })),
      ...alignedWith(index, axis).map((reference) => ({ reference, relatesBy: anyRelation })),
    ].filter(({ reference }) => changed[id(reference, axis)] === 1);
    const anywhere = node.inFlow
      ? []
      : changedOn[axis]!.filter(
          (reference) =>
            !isWithin(baseline, reference, index) && !isWithin(baseline, index, reference),
        ).map((reference) => ({ reference, relatesBy: anyRelation }));
    const flow = flowOf(index);

    const pins = anchorsOf(before).map((value, anchor): Pin => {
      if (same(anchorsOf(after)[anchor]!, value)) {
        return { pinned: true, relation: true, edges: [], grounded: false };
      }
      const keeping = (candidates: typeof references) =>
        candidates
          .filter(({ reference, relatesBy }) =>
            preserved(index, reference, anchor, axis, relatesBy(anchor)),
          )
          .map(({ reference }) => id(reference, axis));
      const near = keeping(references);
      const edges = near.length > 0 ? near : keeping(anywhere);
      const pushed = anchor < 2 && flow.unmatched[anchor]!;
      if (edges.length > 0) {
        return { pinned: true, relation: true, edges, grounded: pushed };
      }
      const wrapped = flow.wrapped && flow.wrapEdges.length > 0;
      return {
        pinned: pushed || wrapped,
        relation: false,
        edges: wrapped ? flow.wrapEdges : [],
        grounded: pushed,
      };
    });
    const pinned = pins.filter((pin) => pin.pinned);
    const relations = pinned.filter((pin) => pin.relation);

    const extent = explainExtent(index, axis, relations);

    const stayed = pins.some((pin) => pin.pinned && pin.relation && pin.edges.length === 0);
    if (stayed && extent.explained) {
      return {
        explained: true,
        extentExplained: true,
        edges: extent.edges,
        grounded: extent.grounded,
      };
    }
    return {
      explained: pinned.length > 0 && extent.explained,
      extentExplained: extent.explained,
      edges: [...pinned.flatMap((pin) => pin.edges), ...extent.edges],
      grounded: pinned.some((pin) => pin.grounded) || (extent.explained && extent.grounded),
    };
  };

  const proportional = (index: number, axis: Axis) => {
    const [before, after] = spans(index, axis);
    const [parentBefore, parentAfter] = spans(baseline.nodes[index]!.parent, axis);
    const parentExtent = parentAfter[1] - parentAfter[0];
    return (
      parentExtent > 0 &&
      parentBefore[1] - parentBefore[0] > 0 &&
      Math.abs(
        (after[1] - after[0]) / parentExtent -
          (before[1] - before[0]) / (parentBefore[1] - parentBefore[0]),
      ) *
        parentExtent <=
        EPSILON
    );
  };

  const nodes = AXES.flatMap((axis) => changedOn[axis]!.map((index) => id(index, axis)));
  const explanations = new Map(nodes.map((node) => [node, explain(node >> 1, (node & 1) as Axis)]));

  const dependents = new Map<number, number[]>(nodes.map((node) => [node, []]));
  explanations.forEach(({ edges }, node) =>
    edges.forEach((edge) => dependents.get(edge)?.push(node)),
  );
  const grounded = new Set<number>();
  const pending = nodes.filter((node) => {
    const explanation = explanations.get(node)!;
    return !explanation.explained || explanation.grounded;
  });
  while (pending.length > 0) {
    const node = pending.pop()!;
    if (!grounded.has(node)) {
      grounded.add(node);
      pending.push(...dependents.get(node)!);
    }
  }

  const origins = new Map<number, { change: GeometryChange; from: number[] }>();
  const addSource = (index: number, change: GeometryChange, from: number[]) => {
    const existing = origins.get(index);
    origins.set(index, {
      change: existing?.change === "resized" ? "resized" : change,
      from: [...(existing?.from ?? []), ...from],
    });
  };
  explanations.forEach((explanation, node) =>
    explanation.explained
      ? undefined
      : addSource(node >> 1, resized[node] && !explanation.extentExplained ? "resized" : "moved", [
          node,
        ]),
  );

  const ungrounded = nodes.filter((node) => !grounded.has(node));
  const loose = new Set(ungrounded);
  const edgesWithin = (node: number) =>
    explanations.get(node)!.edges.filter((edge) => loose.has(edge));
  const components = stronglyConnected(ungrounded, edgesWithin);
  const componentOf = new Map(
    components.flatMap((component, which) => component.map((node) => [node, which] as const)),
  );
  components
    .filter((component, which) =>
      component.every((node) => edgesWithin(node).every((edge) => componentOf.get(edge) === which)),
    )
    .forEach((component) => {
      const edited = component.filter((node) => causeInside[node >> 1]);
      if (edited.length > 0) {
        edited
          .filter((node) =>
            edited.every((other) => other === node || !isWithin(baseline, other >> 1, node >> 1)),
          )
          .forEach((node) => addSource(node >> 1, resized[node] ? "resized" : "moved", component));
        return;
      }
      const resizing = component.filter((node) => resized[node]);
      if (resizing.length > 0) {
        resizing
          .filter((node) =>
            resizing.every((other) => other === node || !isWithin(baseline, other >> 1, node >> 1)),
          )
          .forEach((node) => addSource(node >> 1, "resized", component));
        return;
      }
      const first = component.reduce((earliest, node) =>
        node >> 1 < earliest >> 1 ? node : earliest,
      );
      addSource(first >> 1, "moved", component);
    });

  const affectedBy = (from: number[]) => {
    const seen = new Set<number>();
    const queue = [...from];
    while (queue.length > 0) {
      const node = queue.pop()!;
      if (!seen.has(node)) {
        seen.add(node);
        queue.push(...dependents.get(node)!);
      }
    }
    return [...new Set([...seen].map((node) => node >> 1))];
  };
  return new Map(
    [...origins].map(([index, { change, from }]) => [
      index,
      { change, affected: [index, ...affectedBy(from).filter((other) => other !== index)] },
    ]),
  );
};
