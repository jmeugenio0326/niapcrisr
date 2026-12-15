const baseOfficerAvatars = [
  {
    id: "male-1",
    gender: "Men",
    label: "Property Custodian",
    roleId: "property-custodian",
    hair: "#26364b",
    skin: "#efc5a3",
    jacket: "#294b70",
    shirt: "#f7f9fc",
    tie: "#3779bc",
    background: "#254bd8",
    glasses: false,
    hairBack: "M28 45C23 21 35 9 51 9c19 0 29 14 21 39l-8 8H34z",
    hairFront: "M30 34C31 18 42 13 53 14c8 1 14 6 17 13-9 0-15-3-20-8-4 7-11 11-20 15z"
  },
  {
    id: "male-2",
    gender: "Men",
    label: "Property Officer",
    roleId: "property-officer",
    hair: "#302d2b",
    skin: "#e7b994",
    jacket: "#3d4c61",
    shirt: "#f8f6f1",
    tie: "#557a79",
    background: "#07846a",
    glasses: true,
    hairBack: "M27 44C22 23 33 9 51 8c20 0 29 16 22 38l-8 9H34z",
    hairFront: "M29 31C30 17 41 11 53 13c8 1 14 6 17 14-8-2-14-6-17-10-5 7-13 11-24 14z"
  },
  {
    id: "male-3",
    gender: "Men",
    label: "Cashier Officer",
    roleId: "cashier-officer",
    hair: "#191f29",
    skin: "#f2c9a9",
    jacket: "#27465e",
    shirt: "#fffdf8",
    tie: "#b05b50",
    background: "#c96310",
    glasses: false,
    hairBack: "M27 46C22 23 34 8 51 8c18 0 28 14 22 39l-8 9H34z",
    hairFront: "M28 34C29 20 38 12 53 13c9 1 16 8 18 17-11-2-18-7-22-13-4 7-11 13-21 17z"
  },
  {
    id: "female-1",
    gender: "Women",
    label: "Administrative Aide",
    roleId: "administrative-aide",
    hair: "#342b28",
    skin: "#e9bea0",
    jacket: "#35536f",
    shirt: "#f9fbfd",
    tie: "",
    background: "#7833c7",
    glasses: false,
    hairBack: "M26 48C19 22 33 8 51 8c22 0 31 17 24 48l-4 19-12-8H39l-12 9-4-20z",
    hairFront: "M28 34C29 16 40 10 53 12c12 2 19 12 18 26-7-3-11-9-13-17-7 9-17 13-30 13z"
  },
  {
    id: "female-2",
    gender: "Women",
    label: "Data Encoder",
    roleId: "data-encoder",
    hair: "#1d2829",
    skin: "#f0c4a2",
    jacket: "#365454",
    shirt: "#faf7ef",
    tie: "",
    background: "#c81748",
    glasses: true,
    hairBack: "M26 47C20 22 33 8 51 8c21 0 30 16 24 46l-5 20-12-8H39l-12 8-4-19z",
    hairFront: "M28 34C29 17 40 10 53 12c13 2 19 13 18 27-9-2-14-8-16-16-7 8-16 12-27 11z"
  },
  {
    id: "female-3",
    gender: "Women",
    label: "Property Officer",
    roleId: "property-officer",
    hair: "#302223",
    skin: "#e6b894",
    jacket: "#394a68",
    shirt: "#f8f3ec",
    tie: "",
    background: "#078696",
    glasses: false,
    hairBack: "M26 46C21 20 34 8 51 8c20 0 29 14 24 43l-5 24-12-9H39l-12 9-4-20z",
    hairFront: "M27 34C27 18 39 9 53 12c12 2 19 13 18 27-7-2-12-8-14-16-6 9-16 13-30 12z"
  }
];

const officerAvatars = [
  ...baseOfficerAvatars,
  { ...baseOfficerAvatars[1], id: "male-4", label: "Administrative Aide", roleId: "administrative-aide" },
  { ...baseOfficerAvatars[0], id: "male-5", label: "Data Encoder", roleId: "data-encoder" },
  { ...baseOfficerAvatars[5], id: "female-4", label: "Property Custodian", roleId: "property-custodian" },
  { ...baseOfficerAvatars[3], id: "female-5", label: "Cashier Officer", roleId: "cashier-officer" }
];

export const OFFICER_AVATARS = officerAvatars.filter(
  (avatar) => avatar.roleId !== "cashier-officer" && avatar.roleId !== "data-encoder"
);

export function OfficerAvatar({ avatarId, className = "" }) {
  const avatar = officerAvatars.find((option) => option.id === avatarId) || officerAvatars[0];
  return <svg className={`officer-avatar-art ${className}`.trim()} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <rect width="100" height="100" fill={avatar.background} />
    <circle cx="50" cy="40" r="35" fill="#ffffff" opacity=".2" />
    <path d="M7 101c2-17 13-25 34-29h18c21 4 32 12 34 29z" fill={avatar.jacket} />
    <path d="M42 65h16v15H42z" fill={avatar.skin} />
    <path d={avatar.hairBack} fill={avatar.hair} />
    <ellipse cx="29" cy="46" rx="4" ry="6" fill={avatar.skin} />
    <ellipse cx="71" cy="46" rx="4" ry="6" fill={avatar.skin} />
    <ellipse cx="50" cy="43" rx="21" ry="27" fill={avatar.skin} />
    <path d={avatar.hairFront} fill={avatar.hair} />
    {avatar.roleId === "property-custodian" && <g stroke="#946b22" strokeWidth="1.5" strokeLinejoin="round">
      <path d="M33 21c1-9 7-14 17-14s16 5 17 14z" fill="#f3c64e" />
      <path d="M29 21h42v5H29z" fill="#e2ad36" />
      <path d="M48 9h4v11h-4z" fill="#fff2bd" stroke="none" />
    </g>}
    <path d="M38 40c2-2 5-2 7 0M55 40c2-2 5-2 7 0" fill="none" stroke="#382d29" strokeWidth="1.8" strokeLinecap="round" />
    <ellipse cx="42" cy="46" rx="2.8" ry="3.8" fill="#242b33" />
    <ellipse cx="58" cy="46" rx="2.8" ry="3.8" fill="#242b33" />
    <circle cx="43" cy="44.7" r="1" fill="#fff" />
    <circle cx="59" cy="44.7" r="1" fill="#fff" />
    <ellipse cx="37" cy="53" rx="4" ry="2.3" fill="#ed8e87" opacity=".38" />
    <ellipse cx="63" cy="53" rx="4" ry="2.3" fill="#ed8e87" opacity=".38" />
    <path d="M50 47l-1.6 5 3.2.7" fill="none" stroke="#a96e54" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M45 59c3.2 3.2 6.8 3.2 10 0" fill="none" stroke="#8f4e47" strokeWidth="1.8" strokeLinecap="round" />
    {avatar.glasses && <g fill="none" stroke="#344653" strokeWidth="1.8">
      <rect x="33" y="41" width="17" height="13" rx="5" />
      <rect x="50" y="41" width="17" height="13" rx="5" />
      <path d="M49 46h2M33 44l-3-1M67 44l3-1" strokeLinecap="round" />
    </g>}
    <path d="M37 73l13 11 13-11 10 28H27z" fill={avatar.shirt} />
    {avatar.tie && <path d="M46 76h8l3 7-7 12-7-12z" fill={avatar.tie} />}
    <path d="M34 72l16 12-11 17H7c2-15 11-24 27-29zM66 72L50 84l11 17h32c-2-15-11-24-27-29z" fill={avatar.jacket} />
    <path d="M34 73l8 6M66 73l-8 6" fill="none" stroke="#ffffff" strokeOpacity=".48" strokeWidth="1.7" />
    {avatar.roleId === "property-officer" && <g transform="translate(63 78)">
      <path d="M7 0l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V3z" fill="#f2c65d" stroke="#fff4c8" strokeWidth="1" />
      <path d="M7 4l1.2 2.4 2.7.4-2 1.9.5 2.7L7 10.1l-2.4 1.3.5-2.7-2-1.9 2.7-.4z" fill="#246bfe" />
    </g>}
    {avatar.roleId === "cashier-officer" && <g transform="translate(62 79)">
      <rect width="17" height="13" rx="2.5" fill="#e8f8f2" stroke="#fff" strokeWidth="1.5" />
      <path d="M3 3h11M4 6.5h2m3 0h2m-7 3h2m3 0h2" stroke="#168c68" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="13.5" cy="9.5" r="1.2" fill="#e1ae42" />
    </g>}
    {avatar.roleId === "administrative-aide" && <g transform="translate(63 78)">
      <rect x="1" y="1" width="14" height="16" rx="2" fill="#fff" stroke="#9bb6d5" strokeWidth="1.5" />
      <path d="M5 1V0h6v2M4 6h8M4 9h8M4 12h5" fill="none" stroke="#5682b5" strokeWidth="1.3" strokeLinecap="round" />
    </g>}
    {avatar.roleId === "data-encoder" && <g transform="translate(62 80)">
      <rect width="18" height="12" rx="2" fill="#e9f4f4" stroke="#fff" strokeWidth="1.5" />
      <path d="M3 3h2m2 0h2m2 0h2M3 6h2m2 0h2m2 0h2M5 9h8" stroke="#168c96" strokeWidth="1.5" strokeLinecap="round" />
    </g>}
    <path d="M19 93h10l-2 8H8zM71 93h10l11 8H73z" fill="#ffffff" opacity=".18" />
    <circle cx="70" cy="91" r="2" fill="#f3d37a" />
  </svg>;
}
