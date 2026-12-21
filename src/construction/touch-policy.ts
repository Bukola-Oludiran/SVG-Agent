/** SkillOpt rule for internal edges. The lighter option is an artist's
 * adjustment for long seams. It was kept separate during assessment. */
import type {Touch} from './touch'
export const touchPolicy:Touch={"edge":"flat","fine":"same","angle":"flat","loop":"deep"}
export const fineTouch:Touch={...touchPolicy,fine:'light'}
