# Total lines follows the default branch's first-parent history

Total lines, the size of the code at the end of each period, is the running sum of lines added minus lines deleted over the first-parent history of the default branch, each commit, merge commits included, diffed against its first parent and dated by its committer date (ADR 0016 for the branch and the dates). The sum equals the size of the tracked files at every one of those commits, costs one `git log` per repository and needs no checkout or cache.

`git log --numstat` prints `-` instead of counts for a change with a binary side, so a text file that turns binary, or back, would drift the sum. It prints the same for a file that an attribute such as `-diff` hides, and counts a binary file that an attribute calls text. So the log is read with the attributes of the tree switched off (`GIT_ATTR_SOURCE`, git 2.41 or newer), and for the changes still printed as `-` the lines are counted from both blobs with `git cat-file`, by their content alone. Submodules are left out, also when one replaces a file, and renames are not detected, as a rename does not change the sum.

This deliberately differs from lines changed, which reads non-merge commits wherever they were made. A branch committed in March and merged with a merge commit in April counts in March for lines changed and raises total lines in April, so the change in total lines over a period need not equal lines added minus deleted.

We rejected summing the commits lines changed already reads, which leaves out merge commits and so drifts from the real size, for example after conflicts resolved in a merge. We rejected measuring the tree at the end of every period, which gives the same numbers for one git call per period and repository.
