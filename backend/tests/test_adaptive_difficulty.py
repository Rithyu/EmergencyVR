from app.core.adaptive_difficulty import SessionSummary, compute_adaptive_overrides


def test_no_history_gives_baseline_intermediate():
    decision = compute_adaptive_overrides([])
    assert decision.level == "intermediate"


def test_high_scores_increase_difficulty():
    history = [SessionSummary(overall_score=90, completed=True), SessionSummary(overall_score=92, completed=True)]
    decision = compute_adaptive_overrides(history)
    assert decision.level == "increased"
    assert decision.fire_source_count == 3
    assert "90" in decision.explanation or "92" in decision.explanation or "91" in decision.explanation


def test_low_scores_decrease_difficulty():
    history = [SessionSummary(overall_score=30, completed=True)]
    decision = compute_adaptive_overrides(history)
    assert decision.level == "reduced"
    assert decision.fire_source_count == 1


def test_incomplete_session_decreases_difficulty_even_with_good_score():
    history = [SessionSummary(overall_score=95, completed=False)]
    decision = compute_adaptive_overrides(history)
    assert decision.level == "reduced"


def test_mid_scores_keep_baseline():
    history = [SessionSummary(overall_score=65, completed=True)]
    decision = compute_adaptive_overrides(history)
    assert decision.level == "baseline"


def test_decision_is_deterministic():
    history = [SessionSummary(overall_score=70, completed=True)]
    d1 = compute_adaptive_overrides(history)
    d2 = compute_adaptive_overrides(history)
    assert d1.level == d2.level
    assert d1.fire_source_count == d2.fire_source_count


def test_only_last_three_sessions_considered():
    history = [SessionSummary(overall_score=10, completed=True)] * 5 + [
        SessionSummary(overall_score=95, completed=True)
    ] * 3
    decision = compute_adaptive_overrides(history)
    assert decision.inputs_considered["sessions_considered"] == 3
    assert decision.level == "increased"
