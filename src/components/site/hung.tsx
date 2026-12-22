import type { ReactNode } from "react";

/** A frame on its nail, a little askew. It is only there to be looked at. Without anything in it, the wall shows. */
function Hung({ askew, children }: { /** Degrees to the right. */ askew: number; children?: ReactNode }) {
  return (
    <svg className="hung" style={{ rotate: `${askew}deg` }} viewBox="0 0 260 216" aria-hidden="true">
      <path d="M130 13 58 62M130 13l72 49" fill="none" stroke="#14153a" strokeWidth="2" />
      <circle cx="130" cy="12" r="6.5" fill="#f4f4ff" stroke="#14153a" strokeWidth="2" />
      <path d="M14 58h232l-18 18H32z" fill="#ffffff" />
      <path d="M14 58v152l18-18V76z" fill="#f3f4fd" />
      <path d="M246 58v152l-18-18V76z" fill="#e6e8f6" />
      <path d="M14 210h232l-18-18H32z" fill="#d6d9ee" />
      {children ? (
        <>
          <path d="M32 76h196v116H32z" fill="#c9cde8" />
          <path d="M34 79h192v111H34z" fill="#f4f4ff" />
          {children}
        </>
      ) : null}
    </svg>
  );
}

export const HungNothing = () => <Hung askew={-4} />;

export function HungQuestion() {
  return (
    <Hung askew={3}>
      <path d="M52 94h156v82H52z" fill="#14153a" />
      <g className="hung-question">
        <path d="M112 121c0-22 38-23 38-1 0 13-19 13-19 27" fill="none" stroke="#f4f4ff" strokeWidth="11" />
        <path d="M125 155h12v11h-12z" fill="#ff7a3d" />
      </g>
    </Hung>
  );
}

const corners = [
  [88, 115],
  [200, 115],
  [88, 154],
  [200, 154],
];

/** A letter of which nobody will read the middle. */
export function HungLetter() {
  return (
    <Hung askew={-3.5}>
      <path d="M52 94h156v82H52z" fill="#ffffff" />
      <path d="M66 109h88M66 126h128M66 143h112M66 160h52" fill="none" stroke="#b3b9e2" strokeWidth="7" />
      <path d="M88 115h112v39H88z" fill="#14153a" />
      {corners.map(([x, y]) => (
        <path key={`${x} ${y}`} d={`M${x - 5} ${y - 5}h10v10h-10z`} fill="#ff7a3d" stroke="#14153a" strokeWidth="2" />
      ))}
    </Hung>
  );
}
