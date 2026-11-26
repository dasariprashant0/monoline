'use client';
import {forwardRef, useState, type HTMLAttributes} from 'react';
import {cx} from '../../utils/cx';
import {Slot} from '../../utils/slot';
import {useIsoLayoutEffect} from '../../utils/use-iso-layout-effect';

export interface AvatarProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** Renders your child element as the root. Kept from the Radix version; with no children allowed it renders nothing. */
  asChild?: boolean | undefined;
  /** Image URL. If it fails or is missing, the initials show. */
  src?: string | undefined;
  /** The person's name. Used as the image alt text and to make initials; required so it always has a name. */
  name: string;
  /** `md` (default), `sm` for dense rows or `lg`. */
  size?: 'sm' | 'md' | 'lg' | undefined;
  /** `solid` (default) fills the circle; `line` draws only an outline. */
  variant?: 'solid' | 'line' | undefined;
}

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

/** A person or thing, as an image with an initials fallback. The image is loaded off-screen first and shown only
 *  once it has loaded, so a slow or broken URL never shows a broken-image icon; the server renders the initials. */
export const Avatar = forwardRef<HTMLSpanElement, AvatarProps>(function Avatar(
  {src, name, size = 'md', variant = 'solid', asChild, className, ...rest},
  ref,
) {
  const [loaded, setLoaded] = useState<string | null>(null);
  useIsoLayoutEffect(() => {
    if (!src) return;
    const img = new window.Image();
    const done = () => setLoaded(img.complete && img.naturalWidth > 0 ? src : null);
    img.addEventListener('load', done);
    img.addEventListener('error', done);
    img.src = src;
    done(); // a cached image is complete at once
    return () => {
      img.removeEventListener('load', done);
      img.removeEventListener('error', done);
      setLoaded(null);
    };
  }, [src]);
  const Comp = asChild ? Slot : 'span';
  return (
    <Comp
      ref={ref}
      className={cx('avatar', size !== 'md' && `avatar-${size}`, variant === 'line' && 'avatar-line', className)}
      {...rest}
    >
      {src && loaded === src ? (
        <img src={src} alt={name} />
      ) : (
        <span role="img" aria-label={name}>
          {initials(name)}
        </span>
      )}
    </Comp>
  );
});
