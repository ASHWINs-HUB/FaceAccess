import Svg, {
  Circle,
  Path,
  Rect,
  G,
  Defs,
  LinearGradient,
  Stop,
} from "react-native-svg";
export default function Artwork() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 350 260">
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop stopColor="#5454db" />
          <Stop offset="1" stopColor="#ffc3b2" />
        </LinearGradient>
      </Defs>
      <Circle
        cx="175"
        cy="130"
        r="124"
        stroke="#818cf8"
        strokeOpacity=".38"
        strokeDasharray="4 7"
        fill="#6366f1"
        fillOpacity=".06"
      />
      <G rotation="-15" origin="140,130">
        <Rect x="46" y="44" width="177" height="175" rx="18" fill="#818CF8" />
        <Path d="M46 132 Q90 92 180 161 V198 H46Z" fill="#4338ca" />
      </G>
      <G rotation="10" origin="225,130">
        <Rect x="132" y="35" width="177" height="178" rx="18" fill="#67e8f9" />
        <Circle cx="274" cy="75" r="17" fill="#ecfeff" />
        <Path d="M180 150 L260 106 L309 143 V193 H180Z" fill="#0891b2" />
      </G>
      <Rect x="79" y="24" width="192" height="210" rx="22" fill="#fff" />
      <Rect x="89" y="34" width="172" height="172" rx="14" fill="url(#sky)" />
      <Circle cx="185" cy="108" r="32" fill="#ffe0ba" />
      <Path
        d="M89 149 L126 110 L184 162 L224 120 L261 151 V190 H89Z"
        fill="#6455b7"
      />
      <Path
        d="M89 165 Q146 126 203 168 L261 145 V192 Q261 206 247 206 H103 Q89 206 89 192Z"
        fill="#272964"
      />
      <Path
        d="M109 84V57H136 M214 57H241V84 M109 155V182H136 M214 182H241V155"
        stroke="white"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
      <Circle
        cx="257"
        cy="202"
        r="33"
        fill="#4F46E5"
        stroke="white"
        strokeWidth="4"
      />
      <Path
        d="M249 199V193 A8 8 0 0 1 265 193V199"
        stroke="white"
        strokeWidth="3"
        fill="none"
      />
      <Rect x="244" y="198" width="26" height="19" rx="5" fill="white" />
      <Circle cx="257" cy="207" r="3" fill="#4f46e5" />
    </Svg>
  );
}
