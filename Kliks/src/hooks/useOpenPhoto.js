import { useLocation, useNavigate } from 'react-router-dom';
import { growFrom } from '../lib/morph';
import { photoPath } from '../lib/photo';

/** Opens a photo over the current page, growing out of the thumbnail inside `element` if there is one. */
export function useOpenPhoto() {
  const location = useLocation();
  const navigate = useNavigate();
  return (photo, list, element) => {
    const open = (thumb) => navigate(photoPath(photo.id), { state: { background: location, list, thumb } });
    growFrom(element, open);
  };
}
