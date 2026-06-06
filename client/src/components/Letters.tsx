import { useRef } from "react"

function Letters() {
  const svgRef = useRef<SVGSVGElement>(null)
  const imagesLayerRef = useRef<SVGGElement>(null)

  return (
    <div className="flex items-center justify-center mt-50 h-[50vh] w-full relative">
      <svg
        ref={svgRef}
        id="scene"
        className="w-full block p-24 z-50 pointer-events-none"
        viewBox="0 0 3654 2309"
        aria-hidden="true"
      >
        <defs>
          {/* Duplicate the paths inside defs to create clipPaths for internal lines */}
          <clipPath id="clip-U">
            <path d="M350.8 1267.4C231.6 1267.4 138.4 1234.2 71.2 1167.8C4.00001 1101.4 -29.6 1006.6 -29.6 883.4V413H164.8V876.2C164.8 956.2 181.2 1013.8 214 1049C246.8 1084.2 292.8 1101.8 352 1101.8C411.2 1101.8 457.2 1084.2 490 1049C522.8 1013.8 539.2 956.2 539.2 876.2V413H731.2V883.4C731.2 1006.6 697.6 1101.4 630.4 1167.8C563.2 1234.2 470 1267.4 350.8 1267.4Z" />
          </clipPath>
          <clipPath id="clip-N">
            <path d="M952.6 1253V413H1113.4L1609 1017.8H1531V413H1723V1253H1563.4L1066.6 648.2H1144.6V1253H952.6Z" />
          </clipPath>
          <clipPath id="clip-A">
            <path d="M1841.2 1253L2215.6 413H2407.6L2783.2 1253H2579.2L2272 511.4H2348.8L2040.4 1253H1841.2ZM2028.4 1073L2080 925.4H2512L2564.8 1073H2028.4Z" />
          </clipPath>
          <clipPath id="clip-H">
            <path d="M3475.6 413H3670V1253H3475.6V413ZM3094 1253H2899.6V413H3094V1253ZM3490 908.6H3079.6V744.2H3490V908.6Z" />
          </clipPath>

          {/* Optional: a subtle mask or style for internal lines can be added here */}
        </defs>

        <g stroke="#f7b548" fill="#f7b548" strokeWidth="2">
          <path
            id="U"
            d="M350.8 1267.4C231.6 1267.4 138.4 1234.2 71.2 1167.8C4.00001 1101.4 -29.6 1006.6 -29.6 883.4V413H164.8V876.2C164.8 956.2 181.2 1013.8 214 1049C246.8 1084.2 292.8 1101.8 352 1101.8C411.2 1101.8 457.2 1084.2 490 1049C522.8 1013.8 539.2 956.2 539.2 876.2V413H731.2V883.4C731.2 1006.6 697.6 1101.4 630.4 1167.8C563.2 1234.2 470 1267.4 350.8 1267.4Z"
          />
          <path
            id="N"
            d="M952.6 1253V413H1113.4L1609 1017.8H1531V413H1723V1253H1563.4L1066.6 648.2H1144.6V1253H952.6Z"
          />
          <path
            id="A"
            d="M1841.2 1253L2215.6 413H2407.6L2783.2 1253H2579.2L2272 511.4H2348.8L2040.4 1253H1841.2ZM2028.4 1073L2080 925.4H2512L2564.8 1073H2028.4Z"
          />
          <path
            id="H"
            d="M2893.1 1305V396.3H3046.5V790.2H3497.6V396.3H3651V1305H3497.6V933.2H3046.5V1305H2893.1Z"
          />
        </g>
        {/* Layer where runtime-created <image> elements will be appended */}
        <g ref={imagesLayerRef} id="imagesLayer" />
      </svg>
    </div>
  )
}

export default Letters