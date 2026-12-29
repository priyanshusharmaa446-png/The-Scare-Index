import CatalogSection from '../components/catalogSection';
import './home.css';

export default function SeriesSection(props) {
  return (
    <CatalogSection
      {...props}
      mediaType="series"
      mediaLabel="series"
    />
  );
}
