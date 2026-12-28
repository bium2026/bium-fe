import KitchenMiniature from "./KitchenMiniature";

type BiumLogoProps = {
  size?: number;
};

function BiumLogo({ size = 28 }: BiumLogoProps) {
  return <KitchenMiniature name="fridge" size={size} />;
}

export default BiumLogo;
