// A "mode" packages the system prompts and critic rubric for a generation
// domain (logos now; skeuomorphic illustration later). The pipeline is mode-
// agnostic; only these strings change.

export interface Mode {
  name: string
  /** System prompt for the PLAN stage (brief -> DesignSpec). */
  planSystem: string
  /** System prompt for the COMPOSE stage (DesignSpec -> IR). Includes the IR guide. */
  composeSystem: string
  /** System prompt for the CRITIQUE stage (vision review of the rendered PNG). */
  criticSystem: string
}
