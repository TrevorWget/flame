import { Fragment, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { bindActionCreators } from 'redux';

import { Bookmark, Category } from '../../../interfaces';
import { actionCreators } from '../../../store';
import { State } from '../../../store/reducers';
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

export const CategoryTable = ({ openFormForUpdating }: Props): JSX.Element => {
  const categories = useSelector((state: State) => state.bookmarks.categories);
  const config = useSelector((state: State) => state.config.config);

  const dispatch = useDispatch();
  const {
    pinCategory,
    deleteCategory,
    createNotification,
    reorderCategories,
    updateCategory,
  } = bindActionCreators(actionCreators, dispatch);

  const [localCategories, setLocalCategories] = useState<Category[]>([]);

  // Copy categories array
  useEffect(() => {
    setLocalCategories([...categories]);
  }, [categories]);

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

    const tmpCategories = [...localCategories];
    const [movedCategory] = tmpCategories.splice(sourceIndex, 1);
    tmpCategories.splice(destinationIndex, 0, movedCategory);

    setLocalCategories(tmpCategories);
    reorderCategories(tmpCategories);
  };

  // Action handlers
  const deleteCategoryHandler = (id: number, name: string) => {
    const proceed = window.confirm(
      `Are you sure you want to delete ${name}? It will delete ALL assigned bookmarks`
    );

    if (proceed) {
      deleteCategory(id);
    }
  };

  const updateCategoryHandler = (id: number) => {
    const category = categories.find((c) => c.id === id) as Category;
    openFormForUpdating(category);
  };

  const pinCategoryHandler = (id: number) => {
    const category = categories.find((c) => c.id === id) as Category;
    pinCategory(category);
  };

  const changeCategoryVisibiltyHandler = (id: number) => {
    const category = categories.find((c) => c.id === id) as Category;
    updateCategory(id, { ...category, isPublic: !category.isPublic });
  };

  return (
    <Fragment>
      <Message isPrimary={false}>
        {config.useOrdering === 'orderId' ? (
          <p>You can drag and drop single rows to reorder categories</p>
        ) : (
          <p>
            Custom order is disabled. You can change it in the{' '}
            <Link to="/settings/general">settings</Link>
          </p>
        )}
      </Message>

      <SortableTable
        headers={['Name', 'Visibility', 'Actions']}
        items={localCategories}
        onDragEnd={dragEndHandler}
        renderRow={(category, { isDragging }) => (
          <>
            <td style={{ width: '300px' }}>{category.name}</td>
            <td style={{ width: '300px' }}>
              {category.isPublic ? 'Visible' : 'Hidden'}
            </td>

            {!isDragging ? (
              <TableActions
                entity={category}
                deleteHandler={deleteCategoryHandler}
                updateHandler={updateCategoryHandler}
                pinHanlder={pinCategoryHandler}
                changeVisibilty={changeCategoryVisibiltyHandler}
              />
            ) : (
              <td />
            )}
          </>
        )}
      />
    </Fragment>
  );
};
