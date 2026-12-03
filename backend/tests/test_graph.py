from app.core.graph import load_building_graph


def test_graph_loads_all_nodes_and_edges():
    graph = load_building_graph()
    assert len(graph.nodes) == 25
    assert len(graph.edges) == 25


def test_graph_is_connected():
    graph = load_building_graph()
    start = next(iter(graph.nodes))
    seen = {start}
    stack = [start]
    while stack:
        node = stack.pop()
        for edge in graph.neighbors(node):
            other = graph.other(edge, node)
            if other not in seen:
                seen.add(other)
                stack.append(other)
    assert seen == set(graph.nodes.keys())


def test_staircase_connects_floors():
    graph = load_building_graph()
    stair_edge = next(e for e in graph.edges if e.type == "stair")
    assert graph.nodes[stair_edge.a].floor != graph.nodes[stair_edge.b].floor
