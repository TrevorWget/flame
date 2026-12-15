import { Fragment, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { bindActionCreators } from 'redux';

import { Bookmark, Category } from '../../../interfaces';
import { actionCreators } from '../../../store';
import { State } from '../../../store/reducers';
import { bookmarkTemplate } from '../../../utility';
import { TableActions } from '../../Actions/TableActions';
import { Message } from '../../UI';
import {
  SortableTable,
  SortEnd,
} from '../../UI/Tables/SortableTable/SortableTable';

// Redux
// Typescript
// UI
interface Props {
  openFormForUpdating: (data: Category | Bookmark) => void;
}

export const BookmarksTable = ({ openFormForUpdating }: Props): JSX.Element => {
  const categoryInEdit = useSelector(
    (state: State) => state.bookmarks.categoryInEdit
  );
  const config = useSelector((state: State) => state.config.config);

  const dispatch = useDispatch();
  const {
    deleteBookmark,
    updateBookmark,
    createNotification,
    reorderBookmarks,
  } = bindActionCreators(actionCreators, dispatch);

  const [localBookmarks, setLocalBookmarks] = useState<Bookmark[]>([]);

  // Copy bookmarks array
  useEffect(() => {
    if (categoryInEdit) {
      setLocalBookmarks([...categoryInEdit.bookmarks]);
    }
  }, [categoryInEdit]);

  // Drag and drop handler
  const dragEndHandler = ({ sourceIndex, destinationIndex }: SortEnd): void => {
    if (config.useOrdering !== 'orderId') {
      createNotification({
        title: 'Error',
        message: 'Custom order is disabled',
      });
      return;
    }

    if (destinationIndex == null || sourceIndex < 0) {
      return;
    }

    const tmpBookmarks = [...localBookmarks];
    const [movedBookmark] = tmpBookmarks.splice(sourceIndex, 1);
    tmpBookmarks.splice(destinationIndex, 0, movedBookmark);

    setLocalBookmarks(tmpBookmarks);

    const categoryId = categoryInEdit?.id || -1;
    reorderBookmarks(tmpBookmarks, categoryId);
  };

  // Action hanlders
  const deleteBookmarkHandler = (id: number, name: string) => {
    const categoryId = categoryInEdit?.id || -1;

    const proceed = window.confirm(`Are you sure you want to delete ${name}?`);
    if (proceed) {
      deleteBookmark(id, categoryId);
    }
  };

  const updateBookmarkHandler = (id: number) => {
    const bookmark =
      categoryInEdit?.bookmarks.find((b) => b.id === id) || bookmarkTemplate;

    openFormForUpdating(bookmark);
  };

  const changeBookmarkVisibiltyHandler = (id: number) => {
    const bookmark =
      categoryInEdit?.bookmarks.find((b) => b.id === id) || bookmarkTemplate;

    const categoryId = categoryInEdit?.id || -1;
    const [prev, curr] = [categoryId, categoryId];

    updateBookmark(
      id,
      { ...bookmark, isPublic: !bookmark.isPublic },
      { prev, curr }
    );
  };

  return (
    <Fragment>
      {!categoryInEdit ? (
        <Message isPrimary={false}>
          Switch to grid view and click on the name of category you want to edit
        </Message>
      ) : (
        <Message isPrimary={false}>
          Editing bookmarks from&nbsp;<span>{categoryInEdit.name}</span>
          &nbsp;category
        </Message>
      )}

      {categoryInEdit && (
        <SortableTable
          headers={['Name', 'URL', 'Icon', 'Visibility', 'Category', 'Actions']}
          items={localBookmarks}
          onDragEnd={dragEndHandler}
          renderRow={(bookmark, { isDragging }) => (
            <>
              <td style={{ width: '200px' }}>{bookmark.name}</td>
              <td style={{ width: '200px' }}>{bookmark.url}</td>
              <td style={{ width: '200px' }}>{bookmark.icon}</td>
              <td style={{ width: '200px' }}>
                {bookmark.isPublic ? 'Visible' : 'Hidden'}
              </td>
              <td style={{ width: '200px' }}>{categoryInEdit.name}</td>

              {!isDragging ? (
                <TableActions
                  entity={bookmark}
                  deleteHandler={deleteBookmarkHandler}
                  updateHandler={updateBookmarkHandler}
                  changeVisibilty={changeBookmarkVisibiltyHandler}
                  showPin={false}
                />
              ) : (
                <td />
              )}
            </>
          )}
        />
      )}
    </Fragment>
  );
};
