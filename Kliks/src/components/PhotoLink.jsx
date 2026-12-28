import { Link, useLocation } from 'react-router-dom';
import { useOpenPhoto } from '../hooks/useOpenPhoto';
import { photoPath } from '../lib/photo';

/** Opens a photo over the current page. `list` holds the ids to step through in the viewer. */
const PhotoLink = ({ photo, list, children, ...props }) => {
  const location = useLocation();
  const openPhoto = useOpenPhoto();

  const onClick = (e) => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // let the browser open a tab
    e.preventDefault();
    openPhoto(photo, list, e.currentTarget);
  };

  return (
    <Link to={photoPath(photo.id)} state={{ background: location, list }} onClick={onClick} {...props}>
      {children}
    </Link>
  );
};

export default PhotoLink;
