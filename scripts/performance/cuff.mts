import type { StudioProject } from '../../src/motion/core'
import { artwork, replaceArt } from './switch.mts'

// The wrist turns behind the cuff, which belongs to the forearm. Keep the
// fingertip contour and every rest landmark unchanged.
export function repairSwitchArm(project: StudioProject) {
  const art = artwork(project)
  const cuff = art.match(
    /<path d="M694 811[^>]*><\/path><path d="M703 830[^>]*><\/path>/,
  )?.[0]
  if (
    !cuff ||
    !art.includes('L807 871L791 877L766 790') ||
    !art.includes('M965 853L1008 847')
  )
    throw Error('Expected M84 articulated hand')
  // Carry the uniform from the torso underneath the rotating sleeve.
  // The rounded end and the sleeve share the same radius at the shoulder.
  const shoulder =
    '<g id="shoulder-seat"><path d="M304 770Q334 738 377 740Q418 741 476 759A54 54 0 0 1 466 866L324 911Q260 880 304 770Z" fill="#da472e" stroke="#101333" stroke-width="8"/></g>'
  const updated = art
    .replace('<g id="sleeve"', shoulder + '<g id="sleeve"')
    .replace(
      'L426 782Q447 744 506 784L562 872" fill="#da472e" stroke="#101333" stroke-width="8"/>',
      'L410 812L518 812L562 872" fill="#da472e"/><path d="M529 1010Q454 1023 412 892L410 812M518 812L562 872" fill="none" stroke="#101333" stroke-width="8"/>',
    )
    .replace(cuff, '')
    .replace(
      'L807 871L791 877L766 790',
      'Q819 873 796 873L755 878L728 814Q752 804 775 787',
    )
    .replace(
      /(<g id="finger"[^>]*>.*?<\/g><\/g>)/,
      (_, hand) => hand + '<g id="cuff-front">' + cuff + '</g>',
    )
    .replace(
      '<path d="M963 833L940',
      '<path fill="#c77650" d="M950 817L966 832L970 832L989 799L985 794L950 807Z"/><path d="M963 833L940',
    )
    .replace('M965 853L1008 847', 'M973 853Q991 845 1006 847')
  if (
    !updated.includes('id="cuff-front"') ||
    !updated.includes(shoulder) ||
    !updated.includes('L410 812L518 812')
  )
    throw Error('Missing sleeve or foreground cuff')
  replaceArt(project, updated)
}
