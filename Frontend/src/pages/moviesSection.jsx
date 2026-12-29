import CatalogSection from '../components/catalogSection';
import './home.css';

export default function MoviesSection(props) {
  return (
    <CatalogSection
      {...props}
      mediaType="movies"
      mediaLabel="movie"
      fillInitialCatalog
    />
  );
}
