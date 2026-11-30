import Image from "next/image";
import Link from "next/link";

/*
 * prefetch={false} on every site-chrome link (2026-11-30, performance Phase 4).
 * Since the pages became static, Next prefetches a visible link's WHOLE page
 * payload plus its JavaScript, not the ~1 KB loading stub it fetched while
 * every page was dynamic: measured 9 prefetches / 129 KB of RSC data on a phone
 * opening /about-us, before anything was tapped. Desktop still prefetches on
 * hover; a tap fetches the static page from the CDN.
 */

const Logo: React.FC = () => {
  return (
    <Link prefetch={false} href="/" aria-label="PharmaWallah home">
      <Image
        src= {'/images/logo/logo.svg'}
        alt="PharmaWallah"
        width={100}
        height={30}
        style={{ width: "auto", height: "auto" }}
        quality={100}
      />
    </Link>
  );
};

export default Logo;
