import Cropper from "react-easy-crop";

type Props = {
  image: string;
  crop: { x: number; y: number };
  zoom: number;
  onChange: (crop: { x: number; y: number }, zoom: number) => void;
};

export default function ImageAdjuster({ image, crop, zoom, onChange }: Props) {
  return (
    <div className="relative w-full aspect-video bg-black rounded-xl overflow-hidden">
      <Cropper
        image={image}
        crop={crop}
        zoom={zoom}
        aspect={16 / 9}
        onCropChange={(c) => onChange(c, zoom)}
        onZoomChange={(z) => onChange(crop, z)}
        zoomSpeed={0.15}
        restrictPosition={false}
        objectFit="horizontal-cover"
      />
    </div>
  );
}
