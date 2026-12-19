import React from 'react';
import { FolderObject } from './FolderObject';
import { useFolderDrop } from './dnd';

/** A FolderObject that also accepts dragged notes. */
export function DropFolder(props) {
  const { over, dropProps } = useFolderDrop(props.folder.id, props.folder.name);
  return <FolderObject {...props} over={over} dropProps={dropProps} />;
}
